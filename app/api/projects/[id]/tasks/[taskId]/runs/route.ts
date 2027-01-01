import { authorize } from "@/lib/access"
import { PolicyError } from "@/lib/policy"
import { db, type Project, type Task } from "@/lib/db"
import { publishDraft, PublishError } from "@/lib/publish"
import { cancelRun, demoRepository, isWeatherTask, startRun } from "@/lib/runs"

type Context = { params: Promise<{ id: string; taskId: string }> }

async function lookup({ params }: Context) {
  const { id, taskId } = await params
  const project = db.prepare("SELECT * FROM projects WHERE id = ? AND repository = ?")
    .get(Number(id), demoRepository) as Project | undefined
  const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(taskId), Number(id)) as Task | undefined
  return project && task ? { project, task } : null
}

export async function GET(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const target = await lookup(context)
  if (!target) return new Response(null, { status: 404 })
  const id = new URL(request.url).searchParams.get("run")
  const run = getRun(target.task.id, id)
  return id && !run ? new Response(null, { status: 404 }) : Response.json(run)
}

function getRun(taskId: number, id: string | null) {
  const run = db.prepare(`
    SELECT runs.id, s.status, s.stage, s.updated_at, s.cancellation_requested,
      model, total_tokens, diff, error, base_commit, publications.url AS pr_url,
      run_plans.plan_id, run_plans.spec_id
    FROM runs LEFT JOIN checkouts ON checkouts.id = runs.checkout_id
    JOIN run_state s ON s.id = runs.id
    LEFT JOIN run_plans ON run_plans.run_id = runs.id
    LEFT JOIN publications ON publications.run_id = runs.id
    WHERE runs.task_id = ? AND (? IS NULL OR runs.id = ?) ORDER BY runs.rowid DESC LIMIT 1
  `).get(taskId, id, id)
  if (!run) return null
  const checks = db.prepare(`
    SELECT name, status, exit_code, log FROM run_checks WHERE run_id = ? ORDER BY rowid
  `).all(run.id)
  const events = db.prepare(`
    SELECT stage, event, total_tokens, created_at FROM run_events WHERE run_id = ? ORDER BY id
  `).all(run.id)
  return { ...run, checks, events }
}

export async function PATCH(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const target = await lookup(context)
  const id = new URL(request.url).searchParams.get("run")
  if (!target || !id || !isWeatherTask(target.task)) return new Response(null, { status: 404 })
  try {
    return Response.json(await publishDraft(target.task, target.project.id, id))
  } catch (error) {
    const message = error instanceof PublishError || error instanceof PolicyError ? error.message :
      "Could not publish the draft. Check the workspace and GitHub connection, then retry."
    return Response.json({ error: message }, { status: 409 })
  }
}

export async function POST(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const target = await lookup(context)
  if (!target) return new Response(null, { status: 404 })
  if (!isWeatherTask(target.task)) return Response.json({ error: "Archived demo task." }, { status: 409 })
  const planId = Number(new URL(request.url).searchParams.get("plan"))
  const input = await request.json().catch(() => null)
  const requestKey = request.headers.get("Idempotency-Key")
  if (!requestKey || !/^[a-zA-Z0-9_-]{16,128}$/.test(requestKey)) {
    return Response.json({ error: "A valid request key is required." }, { status: 400 })
  }
  try {
    const result = startRun(target.project, target.task, planId, input?.key, input?.budget, requestKey)
    if (!result) return Response.json({ error: "This task already has an active run." }, { status: 409 })
    return Response.json(getRun(target.task.id, result.id), { status: result.replay ? 200 : 202 })
  } catch (error) {
    if (!(error instanceof PolicyError)) throw error
    return Response.json({ error: error.message }, { status: 409 })
  }
}

export async function DELETE(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const target = await lookup(context)
  const id = new URL(request.url).searchParams.get("run")
  if (!target || !id || !db.prepare("SELECT id FROM runs WHERE id = ? AND task_id = ?")
    .get(id, target.task.id)) return new Response(null, { status: 404 })
  cancelRun(id)
  return new Response(null, { status: 204 })
}
