import Link from "next/link"
import { notFound } from "next/navigation"
import { db, Project, Task, Checkout, AiCheck } from "@/lib/db"
import AiConnection from "../../ai-check"
import TaskRun from "../../task-run"
import TaskAnalysis from "../../task-analysis"
import TaskReview from "../../task-review"
import { lastReview } from "@/lib/review"
import { demoRepository, demoCommit, demoFile, isWeatherTask } from "@/lib/runs"
import CheckoutForm from "../../checkout-form"
import CreateForm from "../../create-form"

export const dynamic = "force-dynamic"

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isSafeInteger(id)) notFound()
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as Project | undefined
  if (!project) notFound()
  const tasks = db.prepare("SELECT * FROM tasks WHERE project_id = ? ORDER BY id DESC").all(id) as Task[]
  const lastCheck = db.prepare(`
    SELECT model, input_tokens, output_tokens, total_tokens
    FROM ai_checks WHERE project_id = ? ORDER BY id DESC LIMIT 1
  `)
    .get(id) as AiCheck | undefined
  const checkouts = db.prepare("SELECT * FROM checkouts WHERE project_id = ? ORDER BY rowid DESC")
    .all(id) as Checkout[]
  return <>
    <Link href="/">← All projects</Link>
    <h1>{project.name}</h1>
    <a href={project.repository}>{project.repository} ↗</a> · {project.branch}
    <div className="columns">
      <section>
        <h2>Tasks</h2>
        {tasks.map(task => <article className="card" key={task.id}>
          <strong>{task.title}</strong>
          <p>{task.description}</p>
          <TaskAnalysis projectId={id} taskId={task.id} />
          <TaskReview projectId={id} taskId={task.id} previous={lastReview(task.id)} />
          {project.repository === demoRepository && (isWeatherTask(task)
            ? <TaskRun projectId={id} taskId={task.id} target={`${demoFile} at ${demoCommit.slice(0, 7)}`} />
            : <small>Previous demo · Archived</small>)}
        </article>)}
        {!tasks.length && <p>No tasks yet.</p>}
      </section>
      <div>
        <CreateForm projectId={id} />
        <CheckoutForm projectId={id} />
        {/* SQLite rows have a null prototype. React needs a plain object across this boundary. */}
        <AiConnection projectId={id} lastCheck={lastCheck && { ...lastCheck }} />
      </div>
    </div>
    {checkouts.length > 0 && <section>
      <h2>Workspaces</h2>
      {checkouts.map(checkout => <article className="card" key={checkout.id}>
        <strong>{checkout.branch}</strong>
        <p><a href={`${checkout.repository}/commit/${checkout.base_commit}`}>{checkout.base_commit}</a></p>
        <small>Workspace {checkout.id}</small>
      </article>)}
    </section>}
  </>
}
