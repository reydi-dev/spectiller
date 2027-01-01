import { authorize, currentUser } from "@/lib/access"
import { transaction } from "@/lib/db"
import { PolicyError, updatePolicy } from "@/lib/policy"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const id = Number((await context.params).id)
  const denied = await authorize(request, id, true)
  if (denied) return denied
  const user = await currentUser()
  if (!user) return new Response(null, { status: 401 })
  const input = await request.json().catch(() => null)
  if (!input || typeof input !== "object") return new Response(null, { status: 400 })
  try {
    return Response.json(transaction(() => updatePolicy(id, user, input)))
  } catch (error) {
    if (!(error instanceof PolicyError)) throw error
    return Response.json({ error: error.message }, { status: 409 })
  }
}
