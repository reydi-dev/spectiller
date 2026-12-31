import { db, type Task } from "@/lib/db"
import { saveSpec, SpecError } from "@/lib/spec"

export async function POST(request: Request, context: { params: Promise<{ id: string; taskId: string }> }) {
  const origin = request.headers.get("origin")
  if (origin && origin !== `http://${request.headers.get("host")}`) {
    return Response.json({ error: "Use the local project page." }, { status: 403 })
  }
  const { id, taskId } = await context.params
  const task = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(taskId), Number(id)) as Task | undefined
  if (!task) return Response.json({ error: "Task not found." }, { status: 404 })
  const input = await request.json().catch(() => null)
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return Response.json({ error: "Invalid specification." }, { status: 400 })
  }
  try {
    const fa = request.headers.get("accept-language") === "fa"
    return Response.json(await saveSpec(Number(id), task, input, fa), { status: 201 })
  } catch (error) {
    if (error instanceof SpecError) return Response.json({ error: error.message }, { status: 409 })
    return Response.json({ error: "Could not generate criteria. Check the Codex connection and retry." }, { status: 502 })
  }
}
