import { cookies } from "next/headers"
import Link from "next/link"
import { db, Project } from "@/lib/db"
import CreateForm from "./create-form"

export const dynamic = "force-dynamic"

export default async function Projects() {
  const projects = db.prepare("SELECT * FROM projects ORDER BY id DESC").all() as Project[]
  const fa = (await cookies()).get("language")?.value === "fa"
  return <>
    <h1>{fa ? "پروژه‌ها" : "Projects"}</h1>
    <div className="columns">
      <section>
        {projects.map(project => (
          <Link className="card" href={`/projects/${project.id}`} key={project.id}>
            <strong>{project.name}</strong>
            <small dir="ltr">{project.repository.replace("https://github.com/", "")} · {project.branch}</small>
          </Link>
        ))}
        {!projects.length && <p>{fa ? "هنوز پروژه‌ای ندارید. اولین پروژه را بسازید." : "No projects yet. Create your first project to get started."}</p>}
      </section>
      <CreateForm />
    </div>
  </>
}
