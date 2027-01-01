import { authorize, invite } from "@/lib/access"
import { db } from "@/lib/db"

type Context = { params: Promise<{ id: string }> }

export async function POST(request: Request, context: Context) {
  const id = Number((await context.params).id)
  const denied = await authorize(request, id, true)
  if (denied) return denied
  const role = (await request.json().catch(() => null))?.role
  if (role !== "reviewer" && role !== "contributor") return new Response(null, { status: 400 })
  return Response.json({ code: invite(id, role) }, { status: 201, headers: { "Cache-Control": "no-store" } })
}

export async function DELETE(request: Request, context: Context) {
  const id = Number((await context.params).id)
  const denied = await authorize(request, id, true)
  if (denied) return denied
  const member = Number(new URL(request.url).searchParams.get("user"))
  if (!Number.isSafeInteger(member)) return new Response(null, { status: 400 })
  const result = db.prepare("DELETE FROM memberships WHERE project_id = ? AND user_id = ? AND role != 'owner'")
    .run(id, member)
  return new Response(null, { status: result.changes ? 204 : 404 })
}
