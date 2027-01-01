import { db, type Task } from "./db"
import { getSpec } from "./spec"
import type { User } from "./access"
import { PolicyError } from "./policy-error"
export { PolicyError } from "./policy-error"

type Rule = {
  pattern: string
  category: "any" | "infrastructure"
  approval: "review" | "scope"
  reason: string
}
type Change = {
  revision: string
  id: number; path: string; category: string; impact: string; author: string
  author_id: number; spec_id: number; policy_id: number; reviewer: string | null
  approved: number | null; eligible: number
}
function pathOf(input: unknown) {
  if (typeof input !== "string" || !input || input.length > 512 ||
      !/^[\p{L}\p{N}_.@+() /-]+$/u.test(input) ||
      input.split("/").some(part => !part || part.trim() !== part || [".", "..", ".git"].includes(part.toLowerCase()))) {
    throw new PolicyError("Use a repository-relative path without traversal or wildcards.")
  }
  return input
}

export function policyFor(projectId: number) {
  const row = db.prepare("SELECT id, rules FROM project_policies WHERE project_id = ? ORDER BY id DESC LIMIT 1")
    .get(projectId) as { id: number; rules: string } | undefined
  return { version: row?.id ?? 0, rules: row ? JSON.parse(row.rules) as Rule[] : [] }
}

type Policy = ReturnType<typeof policyFor>

export function updatePolicy(projectId: number, user: User, input: Record<string, unknown>) {
  const policy = policyFor(projectId)
  if (input.version !== policy.version) throw new PolicyError("Rules changed. Reload the page.")
  const pattern = typeof input.pattern === "string" ? input.pattern.trim() : ""
  pathOf(pattern.replace(/\/\*\*$/, ""))
  const rules = policy.rules.filter(rule => rule.pattern !== pattern)
  if (input.action === "save") {
    const { category, approval, reason } = input
    if ((category !== "any" && category !== "infrastructure") ||
        (approval !== "review" && approval !== "scope") ||
        typeof reason !== "string" || !reason.trim() || reason.length > 500) {
      throw new PolicyError("Choose a category, approval and reason.")
    }
    rules.push({ pattern, category, approval, reason: reason.trim() })
  } else if (input.action !== "remove" || rules.length === policy.rules.length) {
    throw new PolicyError("Select an existing rule.")
  }
  db.prepare("INSERT INTO project_policies (project_id, author_id, rules) VALUES (?, ?, ?)")
    .run(projectId, user.id, JSON.stringify(rules))
  return policyFor(projectId)
}

// Overlapping rules combine. A narrower pattern cannot weaken a directory restriction.
export function matchingRules(policy: Policy, file: string) {
  const path = pathOf(file).normalize("NFC").toLowerCase()
  return policy.rules.filter(rule => {
    const pattern = rule.pattern.normalize("NFC").toLowerCase()
    return pattern.endsWith("/**") ? path.startsWith(pattern.slice(0, -2)) : path === pattern
  })
}

export function taskPolicy(projectId: number, task: Task) {
  const policy = policyFor(projectId)
  const spec = getSpec(projectId, task)
  const specId = spec?.approved && !spec.stale ? spec.id : null
  const rows = db.prepare(`
    SELECT c.*, s.revision, a.username AS author, r.username AS reviewer, d.approved,
      EXISTS(SELECT 1 FROM memberships m WHERE m.project_id = c.project_id
        AND m.user_id = d.reviewer_id AND m.role IN ('owner','reviewer')) AS eligible
    FROM protected_changes c JOIN users a ON a.id = c.author_id
    JOIN task_specs s ON s.id = c.spec_id
    LEFT JOIN change_decisions d ON d.change_id = c.id LEFT JOIN users r ON r.id = d.reviewer_id
    WHERE c.project_id = ? AND c.task_id = ? ORDER BY c.id DESC
  `).all(projectId, task.id) as Change[]
  const seen = new Set<string>()
  const changes = rows.map(change => {
    const rules = matchingRules(policy, change.path)
    const stale = change.policy_id !== policy.version || change.spec_id !== specId || seen.has(change.path) ||
      (change.approved === 1 && !change.eligible)
    seen.add(change.path)
    const status = stale ? "Stale" : change.approved === 0 ? "Rejected" :
      change.approved === 1 || rules.every(rule => rule.approval === "scope") ? "Approved" : "Pending review"
    return { ...change, status }
  })
  return { ...policy, specId, changes }
}

export function requestChange(projectId: number, task: Task, user: User, input: Record<string, unknown>) {
  const state = taskPolicy(projectId, task)
  if (!state.specId || input.specId !== state.specId || input.version !== state.version) {
    throw new PolicyError("Approve the current criteria and reload the rules.")
  }
  const path = pathOf(input.path)
  const rules = matchingRules(state, path)
  if (!rules.length) throw new PolicyError("This path is not protected.")
  const { category, impact } = input
  if (category !== "feature" && category !== "infrastructure") throw new PolicyError("Select a task category.")
  if (category === "feature" && rules.some(rule => rule.category === "infrastructure")) {
    throw new PolicyError("Use a local alternative. Only infrastructure tasks may change this path.")
  }
  if (typeof impact !== "string" || !impact.trim() || impact.length > 500) {
    throw new PolicyError("Explain the impact and why a local change is insufficient.")
  }
  if (state.changes.some(c => c.status !== "Stale" && c.category !== category)) {
    throw new PolicyError("Use the same category for this task revision.")
  }
  db.prepare(`
    INSERT INTO protected_changes (project_id, task_id, spec_id, policy_id, path, category, impact, author_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(projectId, task.id, state.specId, state.version, path, category, impact.trim(), user.id)
}

export function decideChange(projectId: number, task: Task, user: User, input: Record<string, unknown>) {
  const change = taskPolicy(projectId, task).changes.find(c => c.id === input.id)
  if (!change || change.status !== "Pending review" || change.author_id === user.id ||
      typeof input.approved !== "boolean") {
    throw new PolicyError("A different technical reviewer must decide a current request.")
  }
  db.prepare("INSERT INTO change_decisions (change_id, reviewer_id, approved) VALUES (?, ?, ?)")
    .run(change.id, user.id, Number(input.approved))
}

export function permission(projectId: number, task: Task, path: string, revision: string) {
  const policy = policyFor(projectId)
  if (!matchingRules(policy, path).length) return { version: policy.version, changeId: null }
  const state = taskPolicy(projectId, task)
  const change = state.changes.find(c => c.path === path && c.status === "Approved" && c.revision === revision)
  if (!change) throw new PolicyError("Protected file. Use a local alternative or request access in Project rules.")
  return { version: policy.version, changeId: change.id }
}

export function verifyPermission(runId: string, projectId: number, task: Task, path: string, revision: string) {
  const latest = db.prepare("SELECT * FROM tasks WHERE id = ? AND project_id = ?").get(task.id, projectId) as Task
  const current = permission(projectId, latest, path, revision)
  const saved = db.prepare("SELECT policy_id, change_id FROM run_permissions WHERE run_id = ?").get(runId)
  if ((saved?.policy_id ?? 0) !== current.version || (saved?.change_id ?? null) !== current.changeId) {
    throw new PolicyError("Rules or scope changed. Review access and start a new run.")
  }
}
