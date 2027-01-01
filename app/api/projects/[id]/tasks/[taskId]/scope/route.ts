import { currentUser, roleFor, sameOrigin } from "@/lib/access"
import { db, transaction, type Task } from "@/lib/db"
import { decideChange, PolicyError, requestChange, taskPolicy } from "@/lib/policy"

type Context = { params: Promise<{ id: string; taskId: string }> }

async function contextFor(context: Context) {
  const params = await context.params
  const projectId = Number(params.id)
  const user = await currentUser()
  if (!user) return new Response(null, { status: 401 })
  const role = roleFor(user, projectId)
  if (!role) return new Response(null, { status: 403 })
  const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(params.taskId), projectId) as Task | undefined
  if (!task) return new Response(null, { status: 404 })
  return { projectId, task, user, role }
}

export async function GET(_: Request, context: Context) {
  const target = await contextFor(context)
  if (target instanceof Response) return target
  const { projectId, task, role, user } = target
  return Response.json({ ...taskPolicy(projectId, task), role, userId: user.id })
}

export async function POST(request: Request, context: Context) {
  const target = await contextFor(context)
  if (target instanceof Response) return target
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  const input = await request.json().catch(() => null)
  const { projectId, task, user, role } = target
  const change = input?.action === "request" && role !== "reviewer" ? requestChange :
    input?.action === "decide" && role !== "contributor" ? decideChange : null
  if (!change) return new Response(null, { status: 403 })
  try {
    return transaction(() => {
      // Check membership again after reading the body, inside the decision transaction.
      if (roleFor(user, projectId) !== role) return new Response(null, { status: 403 })
      change(projectId, task, user, input)
      return Response.json({ ...taskPolicy(projectId, task), role, userId: user.id })
    })
  } catch (error) {
    if (!(error instanceof PolicyError)) throw error
    return Response.json({ error: error.message }, { status: 409 })
  }
}
