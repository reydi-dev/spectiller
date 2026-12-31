import { cookies } from "next/headers"
import Link from "next/link"
import { notFound } from "next/navigation"
import { db, Project, Task, Checkout, AiCheck } from "@/lib/db"
import AiConnection from "../../ai-check"
import TaskCard from "../../task-card"
import type { Run } from "@/lib/db"
import { demoRepository, demoCommit, demoFile, isWeatherTask } from "@/lib/runs"
import CheckoutForm from "../../checkout-form"
import CreateForm from "../../create-form"

export const dynamic = "force-dynamic"

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isSafeInteger(id)) notFound()
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as Project | undefined
  if (!project) notFound()
  const tasks = db.prepare(`
    SELECT id, title, description,
      (SELECT status FROM runs WHERE task_id = tasks.id ORDER BY rowid DESC LIMIT 1) AS status
    FROM tasks WHERE project_id = ? ORDER BY id DESC
  `).all(id) as (Task & { status: Run["status"] | null })[]
  const lastCheck = db.prepare(`
    SELECT model, input_tokens, output_tokens, total_tokens
    FROM ai_checks WHERE project_id = ? ORDER BY id DESC LIMIT 1
  `)
    .get(id) as AiCheck | undefined
  const checkouts = db.prepare("SELECT * FROM checkouts WHERE project_id = ? ORDER BY rowid DESC")
    .all(id) as Checkout[]
  const fa = (await cookies()).get("language")?.value === "fa"
  return <>
    <Link href="/">{fa ? "همهٔ پروژه‌ها →" : "← All projects"}</Link>
    <h1>{project.name}</h1>
    <a dir="ltr" href={project.repository}>{project.repository} ↗</a> · {project.branch}
    <div className="columns">
      <section>
        <h2>{fa ? "تسک‌ها" : "Tasks"}</h2>
        {tasks.map(({ id: taskId, title, description, status }) => {
          const task = { id: taskId, title, description }
          const demo = project.repository === demoRepository
          const archived = demo && !isWeatherTask(task)
          return <TaskCard key={taskId} task={task} projectId={id} archived={archived}
            initialStatus={status ?? undefined}
            target={demo && !archived ? `${demoFile} at ${demoCommit.slice(0, 7)}` : undefined} />
        })}
        {!tasks.length && <p>{fa ? "هنوز تسکی ثبت نشده است." : "No tasks yet."}</p>}
      </section>
      <div>
        <CreateForm projectId={id} />
        <CheckoutForm projectId={id} />
        {/* SQLite rows have a null prototype. React needs a plain object across this boundary. */}
        <AiConnection projectId={id} lastCheck={lastCheck && { ...lastCheck }} />
      </div>
    </div>
    {checkouts.length > 0 && <section>
      <h2>{fa ? "فضاهای کاری" : "Workspaces"}</h2>
      {checkouts.map(checkout => <article className="card" key={checkout.id}>
        <strong dir="ltr">{checkout.branch}</strong>
        <p><a dir="ltr" href={`${checkout.repository}/commit/${checkout.base_commit}`}>{checkout.base_commit}</a></p>
        <small>{fa ? "فضای کاری" : "Workspace"} <bdi dir="ltr">{checkout.id}</bdi></small>
      </article>)}
    </section>}
  </>
}
