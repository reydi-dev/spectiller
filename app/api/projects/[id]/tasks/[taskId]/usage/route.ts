import { authorize } from "@/lib/access"
import { db, type Project, type Task } from "@/lib/db"
import { approvedPlan } from "@/lib/plan"
import { PolicyError } from "@/lib/policy-error"
import { usageFor } from "@/lib/usage"

export async function GET(request: Request, context: { params: Promise<{ id: string; taskId: string }> }) {
  const { id, taskId } = await context.params
  const denied = await authorize(request, Number(id))
  if (denied) return denied
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(Number(id)) as Project
  const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(taskId), project.id) as Task | undefined
  if (!task) return new Response(null, { status: 404 })
  const planId = new URL(request.url).searchParams.get("plan")
  try {
    const approved = planId ? approvedPlan(project, task, Number(planId)) : null
    return Response.json(usageFor(project, task, approved), { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    if (!(error instanceof PolicyError)) throw error
    return Response.json({ error: error.message }, { status: 409 })
  }
}
