import { execFile } from "node:child_process"
import { readFile, realpath } from "node:fs/promises"
import { verifyPermission } from "./policy"
import { promisify } from "node:util"
import { checkDiff, regularFile, workspacePath } from "./checkout"
import { requiredChecks } from "./checks"
import { db, type Task, type Project } from "./db"
import { verifyRunPlan } from "./plan"
import { demoCommit, demoFile, demoRepository } from "./runs"

const execute = promisify(execFile)
const repo = "reydi-dev/spectiller-demo"
const api = "https://api.github.com"

export class PublishError extends Error {}

async function githubClient() {
  // Read credentials through Git stdin and keep the token inside the server client.
  const credentials = execute("git", ["credential", "fill"], {
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    timeout: 5000,
    encoding: "utf8",
  })
  credentials.child.stdin?.on("error", () => {})
  credentials.child.stdin?.end(`protocol=https\nhost=github.com\npath=${repo}.git\n\n`)
  const { stdout } = await credentials.catch(() => {
    throw new PublishError("Sign in to GitHub with your local Git credential helper.")
  })
  const token = stdout.match(/^password=(.+)$/m)?.[1]
  if (!token) throw new PublishError("No GitHub credential found in the local Git credential helper.")
  return async function github(path: string, body?: object) {
    const response = await fetch(api + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "SpecTiller",
      },
      body: body && JSON.stringify(body),
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000),
    }).catch(() => { throw new PublishError("GitHub is unreachable. Check your connection and retry.") })
    if ([401, 403, 404].includes(response.status)) {
      throw new PublishError("Check your GitHub login and write access to Daybreak.")
    }
    if (!response.ok) throw new PublishError("GitHub could not publish this draft. Retry the same run.")
    return response.json()
  }
}

type Publication = { url: string; branch: string; commit: string }
type VerifiedRun = {
  checkout_id: string; base_commit: string; branch: string; diff: string
  model: string; total_tokens: number
}

export async function publishDraft(task: Task, projectId: number, id: string): Promise<Publication> {
  const run = db.prepare(`
    SELECT checkout_id, base_commit, branch, diff, model, total_tokens
    FROM runs JOIN checkouts ON checkout_id = checkouts.id
    WHERE runs.id = ? AND task_id = ? AND status = 'completed'
      AND repository = ? AND base_commit = ? AND checkouts.project_id = ?
  `).get(id, task.id, demoRepository, demoCommit, projectId) as VerifiedRun | undefined
  const checks = db.prepare("SELECT name, status, exit_code FROM run_checks WHERE run_id = ?").all(id)
  if (!run?.diff || !requiredChecks.every(name =>
    checks.some(c => c.name === name && c.status === "passed" && c.exit_code === 0))) {
    throw new PublishError("Only a completed run with all required checks passed can be published.")
  }
  const saved = db.prepare('SELECT url, branch, commit_sha AS "commit" FROM publications WHERE run_id = ?')
    .get(id) as Publication | undefined
  if (saved) return saved

  const directory = workspacePath(run.checkout_id)
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId) as Project
  const verify = () => {
    verifyPermission(id, projectId, task, demoFile, run.base_commit)
    return verifyRunPlan(id, project, task)
  }
  const { spec, plan } = verify()
  const file = await regularFile(await realpath(directory), demoFile)
  const content = await readFile(file, "utf8")
    .catch(() => { throw new PublishError("The verified file is missing from this workspace.") })
  const { stdout: head } = await execute("git", ["rev-parse", "HEAD"], { cwd: directory })
    .catch(() => { throw new PublishError("Could not read the workspace Git revision.") })
  const diff = await checkDiff(run.checkout_id, AbortSignal.timeout(5000), demoFile)
    .catch(() => { throw new PublishError("Git could not verify the workspace diff.") })
  if (head.trim() !== run.base_commit || diff !== run.diff) {
    throw new PublishError("The workspace has changed. Run the task again before publishing.")
  }
  const github = await githubClient()
  const root = `/repos/${repo}`
  const branch = `spectiller/run-${id}`
  const owner = await github("/user")
  const repository = await github(root)
  if (owner.login !== "reydi-dev" || !repository.permissions?.push) {
    throw new PublishError("Sign in as reydi-dev with write access to Daybreak.")
  }
  // A retry can follow a lost response after GitHub has already created the PR.
  const pulls = await github(`${root}/pulls?state=all&head=reydi-dev:${branch}`)
  let pull = pulls.find((item: { head: { ref: string } }) => item.head.ref === branch)
  if (!pull) {
    if (db.prepare("SELECT 1 FROM publication_attempts WHERE run_id = ?").get(id)) {
      throw new PublishError("Publication outcome unknown. Check GitHub before retrying.")
    }
    const base = await github(`${root}/branches/${run.branch}`)
    if (repository.default_branch !== run.branch || base.commit.sha !== run.base_commit) {
      throw new PublishError("The default branch has moved. Verify a fresh run before publishing.")
    }
    verify()
    const tree = await github(`${root}/git/trees`, {
      base_tree: base.commit.commit.tree.sha,
      tree: [{ path: demoFile, mode: "100644", type: "blob", content }],
    })
    const refs = await github(`${root}/git/matching-refs/heads/${branch}`)
    const ref = refs.find((item: { ref: string }) => item.ref === `refs/heads/${branch}`)
    // A previous attempt may have created the branch but stopped before opening the PR.
    if (ref) {
      const commit = await github(`${root}/git/commits/${ref.object.sha}`)
      if (commit.tree.sha !== tree.sha || commit.parents[0]?.sha !== run.base_commit) {
        throw new PublishError("The run branch contains a different change. Review it on GitHub.")
      }
    } else {
      const commit = await github(`${root}/git/commits`, {
        message: task.title, tree: tree.sha, parents: [run.base_commit],
      })
      verify()
      await github(`${root}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.sha })
    }
    const summary = run.diff.includes("+          <b>{format(temperature)}</b>")
      ? "Use the current temperature formatter for each forecast value so switching units converts and rounds all three days."
      : `Update \`${demoFile}\` for the verified Daybreak task.`
    verify()
    // Reserve the only PR creation attempt before the network call. A lost response is reconciled by branch.
    const claimed = db.prepare("INSERT OR IGNORE INTO publication_attempts (run_id) VALUES (?)").run(id)
    if (!claimed.changes) throw new PublishError("Publication outcome unknown. Check GitHub before retrying.")
    pull = await github(`${root}/pulls`, {
      title: task.title, head: branch, base: run.branch, draft: true,
      body: [
        "## Change", summary,
        "## Task", task.description, "## Verification",
        ...requiredChecks.map(name => `- ${name} passed (exit 0)`),
        `- Base commit: \`${run.base_commit}\``, `- Changed file: \`${demoFile}\``,
        `- SpecTiller plan: ${plan.id} · Specification: ${spec.id}`,
        `- Model: ${run.model} · ${run.total_tokens} tokens`, `- SpecTiller run: \`${id}\``,
      ].join("\n\n"),
    })
  }
  const result = { url: pull.html_url, branch, commit: pull.head.sha }
  db.prepare("INSERT OR IGNORE INTO publications (run_id, url, branch, commit_sha) VALUES (?, ?, ?, ?)")
    .run(id, result.url, branch, result.commit)
  return result
}
