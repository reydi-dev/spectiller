import { db, transaction } from "@/lib/db"
import { currentUser, projectsFor, sameOrigin } from "@/lib/access"
import { verifyRepository } from "@/lib/github"

export async function GET() {
  const user = await currentUser()
  if (!user) return new Response(null, { status: 401 })
  return Response.json(projectsFor(user))
}

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return new Response(null, { status: 401 })
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const input = await request.json().catch(() => null)
  const name = typeof input?.name === "string" && input.name.trim()
  if (!name || typeof input.repository !== "string") {
    return Response.json({ error: "Enter a project name and repository URL." }, { status: 400 })
  }
  const result = await verifyRepository(input.repository.trim())
  if ("error" in result) return Response.json(result, { status: 422 })

  const id = transaction(() => {
    const project = db.prepare("INSERT INTO projects (name, repository, branch) VALUES (?, ?, ?)")
      .run(name, result.repository, result.branch)
    db.prepare("INSERT INTO memberships VALUES (?, ?, 'owner')").run(project.lastInsertRowid, user.id)
    return Number(project.lastInsertRowid)
  })
  return Response.json({ id }, { status: 201 })
}
