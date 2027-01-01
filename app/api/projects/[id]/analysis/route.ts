import { authorize } from "@/lib/access"
import { analyzeTask, getIndex, refreshIndex } from "@/lib/analysis"
import { db, type Project, type Task } from "@/lib/db"
import { verifyRepository } from "@/lib/github"

type Context = { params: Promise<{ id: string }> }

async function findProject(context: Context) {
  const id = Number((await context.params).id)
  if (!Number.isSafeInteger(id)) return
  return db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as Project | undefined
}

export async function GET(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const project = await findProject(context)
  const params = new URL(request.url).searchParams
  const task = project && db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?")
    .get(Number(params.get("task")), project.id) as Task | undefined
  if (!project || !task) return Response.json({ error: "Task not found." }, { status: 404 })
  const index = getIndex(project.id)
  if (!index) return Response.json({ error: "Index the repository first." }, { status: 409 })
  return Response.json(analyzeTask(index, task, params.get("depth") === "deep"))
}

export async function POST(request: Request, context: Context) {
  const denied = await authorize(request, Number((await context.params).id))
  if (denied) return denied
  const project = await findProject(context)
  if (!project) return Response.json({ error: "Project not found." }, { status: 404 })
  const verified = await verifyRepository(project.repository)
  if ("error" in verified) return Response.json(verified, { status: 422 })
  if (verified.repository !== project.repository) {
    return Response.json({ error: "The repository URL changed. Check the project." }, { status: 409 })
  }
  try {
    return Response.json(await refreshIndex(project))
  } catch (error) {
    const message = error instanceof Error && error.message === "Repository exceeds the indexing limit."
      ? error.message : "Could not index this repository. Check Git and the repository connection."
    return Response.json({ error: message }, { status: 502 })
  }
}
