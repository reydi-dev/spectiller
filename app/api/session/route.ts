import { cookies } from "next/headers"
import { sameOrigin, sessionCookie, sessionSeconds, signIn, signOut } from "@/lib/access"

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const input = await request.json().catch(() => null)
  const username = typeof input?.username === "string" ? input.username.trim().toLowerCase() : ""
  const password = input?.password
  const code = input?.code ?? ""
  if (!/^[a-z0-9._-]{3,48}$/.test(username) || typeof password !== "string" ||
      password.length < 12 || password.length > 256 || typeof code !== "string") {
    return Response.json({ error: "Check the username and password requirements." }, { status: 400 })
  }
  const token = await signIn(username, password, code.trim())
  if (!token) return Response.json({ error: "Invalid credentials or invitation." }, { status: 401 })
  const jar = await cookies()
  jar.set(sessionCookie, token, {
    httpOnly: true, sameSite: "strict", path: "/", maxAge: sessionSeconds,
    secure: new URL(request.url).protocol === "https:",
  })
  return new Response(null, { status: 204 })
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  await signOut()
  return new Response(null, { status: 204 })
}
