import { authorize } from "@/lib/access"
import { prepareCheckout } from "@/lib/checkout"
import { db, type Project } from "@/lib/db"
import { verifyRepository } from "@/lib/github"

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await authorize(request, Number((await params).id))
  if (denied) return denied
  const id = Number((await params).id)
  const project = Number.isSafeInteger(id)
    ? db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as Project | undefined
    : undefined
  if (!project) return Response.json({ error: "Project not found." }, { status: 404 })

  const input = await request.json().catch(() => null)
  const commit = input?.commit
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (commit !== undefined && (typeof commit !== "string" || !/^[a-f0-9]{40}$/i.test(commit)))) {
    return Response.json({ error: "Enter a full 40-character commit SHA or leave it blank." }, { status: 400 })
  }

  const verified = await verifyRepository(project.repository)
  if ("error" in verified) return Response.json(verified, { status: 422 })
  try {
    const checkout = await prepareCheckout({ ...project, repository: verified.repository }, commit)
    return Response.json(checkout, { status: 201 })
  } catch {
    return Response.json({
      error: "Could not prepare the workspace. Check Git, repository access and the commit SHA.",
    }, { status: 502 })
  }
}
