import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { lstat, mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import { promisify } from "node:util"
import { db, type Project } from "./db"
import { PolicyError } from "./policy-error"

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

function validateRepository(project: Project) {
  if (!/^https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(project.repository)) {
    throw new Error("Invalid GitHub repository URL")
  }
}

export async function prepareCheckout(project: Project, commit?: string, signal?: AbortSignal, id: string = randomUUID()) {
  validateRepository(project)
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

export async function readSnapshot<T>(project: Project, read: (source: {
  branch: string
  revision: string
  entries: string[]
  readBlob: (hash: string) => Promise<string>
}) => Promise<T>, pinnedRevision?: string) {
  validateRepository(project)
  const directory = await mkdtemp(resolve(tmpdir(), "spectiller-index-"))
  const signal = AbortSignal.timeout(90_000)
  try {
    // Read committed objects directly so indexing never sees local edits or follows symlinks.
    await git(directory, signal, "clone", "--depth=1", "--no-checkout", "--", project.repository, ".")
    const branch = await git(directory, signal, "symbolic-ref", "--short", "HEAD")
    const tip = await git(directory, signal, "rev-parse", "HEAD")
    // A review must use the indexed revision even if the default branch has advanced.
    if (pinnedRevision && pinnedRevision !== tip) {
      await git(directory, signal, "fetch", "--depth=1", "origin", pinnedRevision)
    }
    const revision = pinnedRevision ?? tip
    const tree = await git(directory, signal, "ls-tree", "-rlz", revision)
    return await read({
      branch, revision, entries: tree.split("\0"),
      readBlob: hash => git(directory, signal, "cat-file", "blob", hash),
    })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

export async function regularFile(root: string, file: string) {
  const path = resolve(root, file)
  // Resolve every parent, including links that point back into the checkout.
  if (file.split("/").some(part => !part || part === "." || part === "..") ||
      !path.startsWith(root + "/") || await realpath(path) !== path || !(await lstat(path)).isFile()) {
    throw new PolicyError("Only regular files inside the workspace may be changed.")
  }
  return path
}

export async function checkDiff(id: string, signal: AbortSignal, expected: string) {
  const directory = workspacePath(id)
  // Raw NUL-delimited entries avoid quoted path ambiguity. A rename becomes a deletion and an addition.
  const raw = await git(directory, signal, "diff", "--raw", "-z", "--no-renames", "--no-ext-diff", "HEAD")
  if (raw) {
    const [header, path, end] = raw.split("\0")
    if (!/^:100644 100644 [a-f0-9]+ [a-f0-9]+ M$/.test(header) || path !== expected || end !== "") {
      throw new PolicyError("The patch must only modify the approved regular file.")
    }
    await regularFile(await realpath(directory), expected)
  }
  await git(directory, signal, "diff", "--check")
  return git(directory, signal, "diff", "--no-ext-diff", "--no-textconv", "HEAD")
}
