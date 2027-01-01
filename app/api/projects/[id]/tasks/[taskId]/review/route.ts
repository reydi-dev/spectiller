import { authorize } from "@/lib/access"
import { db, type Project, type Task } from "@/lib/db"
import { lastReview, reviewTask } from "@/lib/review"
import { getSpec } from "@/lib/spec"

type Context = { params: Promise<{ id: string; taskId: string }> }

async function target(context: Context) {
  const { id, taskId } = await context.params
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(Number(id)) as Project | undefined
  const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(taskId), Number(id)) as Task | undefined
  return project && task ? { project, task } : null
}

export async function GET(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const match = await target(context)
  if (!match) return new Response(null, { status: 404 })
  const review = lastReview(match.task.id)
  if (new URL(request.url).searchParams.get("details") === "1") {
    return Response.json({ review, spec: getSpec(match.project.id, match.task) })
  }
  return Response.json(review)
}

export async function POST(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const match = await target(context)
  if (!match) return Response.json({ error: "Task not found." }, { status: 404 })
  try {
    const report = await reviewTask(match.project, match.task, request.headers.get("accept-language") === "fa")
    if (!report) return Response.json({ error: "Index the repository first." }, { status: 409 })
    return Response.json(report)
  } catch {
    return Response.json({
      error: "Review failed. Check the indexed revision and Codex connection, then retry.",
    }, { status: 502 })
  }
}
