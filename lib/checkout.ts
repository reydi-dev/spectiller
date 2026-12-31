import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdir, rm } from "node:fs/promises"
import { resolve } from "node:path"
import { promisify } from "node:util"
import { db, type Project } from "./db"

const execute = promisify(execFile)

export function workspacePath(id: string) {
  return resolve("data/workspaces", id)
}

async function git(cwd: string, signal: AbortSignal | undefined, ...args: string[]) {
  const { stdout } = await execute("git", args, {
    cwd,
    signal,
    timeout: 60_000,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: process.env.NODE_ENV,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_TERMINAL_PROMPT: "0",
      GIT_ALLOW_PROTOCOL: "https",
    },
  })
  return stdout.trim()
}

export async function prepareCheckout(project: Project, commit?: string, signal?: AbortSignal) {
  if (!/^https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(project.repository)) {
    throw new Error("Invalid GitHub repository URL")
  }
  const id = randomUUID()
  const directory = workspacePath(id)
  await mkdir(resolve("data/workspaces"), { recursive: true, mode: 0o700 })
  // Claim the directory before cleanup can run so a failed attempt owns everything it removes.
  await mkdir(directory, { mode: 0o700 })
  try {
    await git(directory, signal, "clone", "--depth=1", "--no-checkout", "--", project.repository, ".")
    // Read the default branch before detaching HEAD at the selected revision.
    const branch = await git(directory, signal, "symbolic-ref", "--short", "HEAD")
    if (commit) await git(directory, signal, "fetch", "--depth=1", "origin", commit)
    const baseCommit = await git(directory, signal, "rev-parse", "--verify", commit ?? "HEAD")
    await git(directory, signal, "checkout", "--detach", baseCommit)
    signal?.throwIfAborted()
    db.prepare(`
      INSERT INTO checkouts (id, project_id, repository, branch, base_commit)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, project.id, project.repository, branch, baseCommit)
    return { id, repository: project.repository, branch, base_commit: baseCommit }
  } catch (error) {
    await rm(directory, { recursive: true, force: true })
    throw error
  }
}

export async function checkDiff(id: string, signal: AbortSignal) {
  const directory = workspacePath(id)
  await git(directory, signal, "diff", "--check")
  return git(directory, signal, "diff", "--no-ext-diff", "--no-textconv", "HEAD")
}
