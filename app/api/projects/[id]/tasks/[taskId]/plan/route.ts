import { authorize, currentUser } from "@/lib/access"
import { db, type Project, type Task } from "@/lib/db"
import { planFor, savePlan } from "@/lib/plan"
import { PolicyError } from "@/lib/policy"

type Context = { params: Promise<{ id: string; taskId: string }> }

async function lookup(request: Request, context: Context) {
  const { id, taskId } = await context.params
  const denied = await authorize(request, Number(id))
  if (denied) return denied
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(Number(id)) as Project
  const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(taskId), project.id) as Task | undefined
  return task ? { project, task } : new Response(null, { status: 404 })
}

export async function GET(request: Request, context: Context) {
  const target = await lookup(request, context)
  if (target instanceof Response) return target
  return Response.json(planFor(target.project, target.task))
}

export async function POST(request: Request, context: Context) {
  const target = await lookup(request, context)
  if (target instanceof Response) return target
  const user = await currentUser()
  if (!user) return new Response(null, { status: 401 })
  const input = await request.json().catch(() => null)
  if (!input || typeof input !== "object") return new Response(null, { status: 400 })
  try {
    const fa = request.headers.get("accept-language") === "fa"
    return Response.json(await savePlan(target.project, target.task, user, input, fa), { status: 201 })
  } catch (error) {
    if (error instanceof PolicyError) return Response.json({ error: error.message }, { status: 409 })
    return Response.json({ error: "Could not generate the plan. Check the Codex connection and retry." }, { status: 502 })
  }
}
