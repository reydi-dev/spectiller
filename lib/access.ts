import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { cookies } from "next/headers"
import { db, transaction } from "./db"

export const sessionCookie = "spectiller_session"
export const sessionSeconds = 12 * 60 * 60
export type Role = "owner" | "contributor" | "reviewer"
export type User = { id: number; username: string }
const derive = promisify(scrypt)
const digest = (token: string) => createHash("sha256").update(token).digest("hex")
const newToken = () => randomBytes(32).toString("base64url")

export async function currentUser() {
  const token = (await cookies()).get(sessionCookie)?.value
  if (!token) return
  return db.prepare(`
    SELECT users.id, username FROM sessions JOIN users ON users.id = user_id
    WHERE token_hash = ? AND expires > ?
  `).get(digest(token), Date.now()) as User | undefined
}

export async function signOut() {
  const jar = await cookies()
  const token = jar.get(sessionCookie)?.value
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(digest(token))
  jar.delete(sessionCookie)
}

export function invite(projectId: number, role: "contributor" | "reviewer") {
  const code = newToken()
  db.prepare("INSERT INTO invitations VALUES (?, ?, ?, ?)").run(
    digest(code), projectId, role, Date.now() + 24 * 3600_000,
  )
  return code
}

export async function signIn(username: string, password: string, code: string) {
  const existing = db.prepare("SELECT id, password_hash FROM users WHERE username = ?")
    .get(username) as { id: number; password_hash: string } | undefined
  if (!existing && !code) return
  const [salt, saved] = existing?.password_hash.split(":") ?? [randomBytes(16).toString("hex")]
  const key = await derive(password, salt, 64) as Buffer
  if (existing && !timingSafeEqual(key, Buffer.from(saved, "hex"))) return

  return transaction(() => {
    const invitation = code && db.prepare(`
      SELECT project_id, role FROM invitations WHERE token_hash = ? AND expires > ?
    `).get(digest(code), Date.now())
    if (code && !invitation) return
    if (invitation && invitation.project_id === null && db.prepare("SELECT 1 FROM users").get()) return
    if (existing && invitation && db.prepare("SELECT 1 FROM memberships WHERE project_id = ? AND user_id = ?")
      .get(invitation.project_id, existing.id)) return
    const id = existing?.id ?? db.prepare(`
      INSERT INTO users (username, password_hash) VALUES (?, ?) ON CONFLICT(username) DO NOTHING
    `).run(username, salt + ":" + key.toString("hex")).lastInsertRowid
    if (!id) return
    if (invitation) {
      // Only the first owner claims legacy projects. Tasks and run history keep their IDs.
      if (invitation.project_id === null) {
        db.prepare("INSERT INTO memberships SELECT id, ?, 'owner' FROM projects").run(id)
      } else {
        db.prepare("INSERT INTO memberships VALUES (?, ?, ?)").run(invitation.project_id, id, invitation.role)
      }
      db.prepare("DELETE FROM invitations WHERE token_hash = ?").run(digest(code))
    }
    const token = newToken()
    db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now())
    db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(digest(token), id, Date.now() + sessionSeconds * 1000)
    return token
  })
}

export function projectsFor(user: User) {
  return db.prepare(`
    SELECT projects.*, role FROM projects JOIN memberships ON project_id = projects.id
    WHERE user_id = ? ORDER BY projects.id DESC
  `).all(user.id)
}

export function roleFor(user: User, id: number) {
  return db.prepare("SELECT role FROM memberships WHERE user_id = ? AND project_id = ?")
    .get(user.id, id)?.role as Role | undefined
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  return !origin || origin === 'http://' + request.headers.get("host")
}

export async function authorize(request: Request, id: number, ownerOnly = false) {
  const user = await currentUser()
  if (!user) return Response.json({ error: "Sign in required." }, { status: 401 })
  const role = roleFor(user, id)
  if (!role || (ownerOnly && role !== "owner") ||
      (request.method !== "GET" && (role === "reviewer" || !sameOrigin(request)))) {
    return Response.json({ error: "Access denied." }, { status: 403 })
  }
}
