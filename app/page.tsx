import { cookies } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"
import { currentUser, projectsFor, type Role } from "@/lib/access"
import type { Project } from "@/lib/db"
import { persian } from "./persian"
import CreateForm from "./create-form"

export const dynamic = "force-dynamic"

export default async function Projects() {
  const user = await currentUser()
  if (!user) redirect("/sign-in")
  const projects = projectsFor(user) as (Project & { role: Role })[]
  const fa = (await cookies()).get("language")?.value === "fa"
  return <>
    <h1>{fa ? "پروژه‌ها" : "Projects"}</h1>
    <div className="columns">
      <section>
        {projects.map(project => (
          <Link className="card" href={`/projects/${project.id}`} key={project.id}>
            <strong>{project.name}</strong>
            <small>{fa ? persian[project.role] : project.role}</small>
            <small dir="ltr">{project.repository.replace("https://github.com/", "")} · {project.branch}</small>
          </Link>
        ))}
        {!projects.length && <p>{fa ? "هنوز پروژه‌ای ندارید. اولین پروژه را بسازید." : "No projects yet. Create your first project to get started."}</p>}
      </section>
      <CreateForm />
    </div>
  </>
}
