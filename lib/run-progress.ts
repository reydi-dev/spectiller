import { randomUUID } from "node:crypto"
import { rm } from "node:fs/promises"
import { workspacePath } from "./checkout"
import { db, transaction } from "./db"
import { PolicyError } from "./policy-error"

export function recordEvent(id: string, event: string) {
  // Persist only application-defined labels and counters, never subprocess output or credentials.
  db.prepare(`
    INSERT INTO run_events (run_id, stage, event, total_tokens)
    SELECT r.id, p.stage, ?, r.total_tokens FROM runs r JOIN run_progress p ON p.run_id = r.id
    WHERE r.id = ?
  `).run(event, id)
}

export function recordStage(id: string, stage: string) {
  const updated = db.prepare(`
    UPDATE run_progress SET stage = ?, updated_at = CURRENT_TIMESTAMP
    WHERE run_id = ? AND cancellation_requested = 0 AND interrupted = 0
      AND EXISTS (SELECT 1 FROM runs WHERE id = ? AND status = 'running')
      AND worker_pid = ?
  `).run(stage, id, id, process.pid)
  if (!updated.changes) throw new PolicyError("Run cancelled.")
  recordEvent(id, "Stage started")
}

export function requestCancellation(id: string) {
  transaction(() => {
    const changed = db.prepare(`
      UPDATE run_progress SET cancellation_requested = 1, updated_at = CURRENT_TIMESTAMP
      WHERE run_id = ? AND cancellation_requested = 0
        AND EXISTS (SELECT 1 FROM runs WHERE id = ? AND status IN ('queued','running'))
    `).run(id, id)
    if (!changed.changes) return
    recordEvent(id, "Cancellation requested")
    // A queued job has no worker to acknowledge cancellation.
    const queued = db.prepare("UPDATE runs SET status = 'cancelled', error = 'Run cancelled.' WHERE id = ? AND status = 'queued'")
      .run(id)
    if (queued.changes) recordEvent(id, "cancelled")
  })
}

export function claimJob(owner: string) {
  return transaction(() => {
    // Daybreak uses one fixed preview port, so only one run can occupy it on this host.
    const job = db.prepare(`
      SELECT r.id FROM runs r JOIN run_jobs j ON j.run_id = r.id JOIN run_progress p ON p.run_id = r.id
      WHERE r.status = 'queued' AND p.cancellation_requested = 0 AND j.owner IS NULL
        AND j.cleanup_pending = 0 AND j.attempts < 2
        AND NOT EXISTS (SELECT 1 FROM runs WHERE status = 'running')
      ORDER BY r.rowid LIMIT 1
    `).get() as { id: string } | undefined
    if (!job) return
    db.prepare("UPDATE run_jobs SET owner = ?, attempts = attempts + 1, workspace_id = ? WHERE run_id = ?")
      .run(owner, randomUUID(), job.id)
    db.prepare("UPDATE runs SET status = 'running' WHERE id = ?").run(job.id)
    db.prepare("UPDATE run_progress SET worker_pid = ? WHERE run_id = ?").run(process.pid, job.id)
    recordStage(job.id, "Preparing workspace")
    return job.id
  })
}

export function finishJob(id: string, owner: string, outcome: "completed" | "failed" | "interrupted" | "retry",
  error: string | null) {
  transaction(() => {
    const job = db.prepare(`
      SELECT p.cancellation_requested, p.stage, j.attempts FROM run_jobs j
      JOIN run_progress p ON p.run_id = j.run_id JOIN runs r ON r.id = j.run_id
      WHERE j.run_id = ? AND j.owner = ? AND r.status = 'running'
    `).get(id, owner)
    if (!job) return
    const cancelled = !!job.cancellation_requested
    // Only checkout can be repeated. Before invoking Codex the worker has persisted a later stage.
    const retry = !cancelled && outcome === "retry" && job.stage === "Preparing workspace" && Number(job.attempts) < 2
    const interrupted = !cancelled && (outcome === "interrupted" || outcome === "retry" && !retry)
    const status = cancelled ? "cancelled" : retry ? "queued" : interrupted ? "failed" : outcome
    const reason = cancelled ? "Run cancelled." : retry ? null : error
    db.prepare("UPDATE runs SET status = ?, error = ? WHERE id = ?").run(status, reason, id)
    db.prepare("UPDATE run_jobs SET owner = NULL, cleanup_pending = ? WHERE run_id = ?")
      .run(status === "completed" ? 0 : 1, id)
    db.prepare(`
      UPDATE run_progress SET interrupted = ?, worker_pid = 0, updated_at = CURRENT_TIMESTAMP
      WHERE run_id = ?
    `).run(Number(interrupted), id)
    recordEvent(id, retry ? "Retry scheduled" : interrupted ? "interrupted" : status)
  })
}

function isAlive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH"
  }
}

export function recoverInterruptedRuns() {
  const active = db.prepare(`
    SELECT r.id, r.task_id, p.worker_pid, p.cancellation_requested, j.owner, p.stage
    FROM runs r LEFT JOIN run_progress p ON p.run_id = r.id LEFT JOIN run_jobs j ON j.run_id = r.id
    WHERE r.status = 'running' OR (r.status = 'queued' AND j.run_id IS NULL)
  `).all() as { id: string; task_id: number; worker_pid: number | null; cancellation_requested: number | null;
    owner: string | null; stage: string | null }[]
  for (const run of active) {
    if (run.worker_pid && isAlive(run.worker_pid)) continue
    const reason = "Worker stopped during this run. Review before retrying."
    if (run.owner) {
      finishJob(run.id, run.owner, run.stage === "Preparing workspace" ? "retry" : "interrupted", reason)
      continue
    }
    // Preserve unfinished runs from the earlier in-process runner without replaying them.
    transaction(() => {
      db.prepare(`
        INSERT INTO run_progress (run_id, task_id, request_key, worker_pid, stage)
        VALUES (?, ?, ?, 0, 'Unknown stage') ON CONFLICT(run_id) DO NOTHING
      `).run(run.id, run.task_id, "legacy:" + run.id)
      db.prepare("UPDATE run_progress SET interrupted = ?, updated_at = CURRENT_TIMESTAMP WHERE run_id = ?")
        .run(run.cancellation_requested ? 0 : 1, run.id)
      db.prepare("UPDATE runs SET status = ?, error = ? WHERE id = ?").run(
        run.cancellation_requested ? "cancelled" : "failed", run.cancellation_requested ? "Run cancelled." : reason, run.id,
      )
    })
  }
}

export async function cleanupWorkspaces() {
  const jobs = db.prepare("SELECT run_id, workspace_id FROM run_jobs WHERE cleanup_pending = 1")
    .all() as { run_id: string; workspace_id: string }[]
  for (const job of jobs) {
    // Only a UUID reserved by this job may be removed. Never sweep user-prepared checkouts.
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(job.workspace_id)) {
      throw new Error("Invalid workspace ID.")
    }
    await rm(workspacePath(job.workspace_id), { recursive: true, force: true, maxRetries: 2 })
    transaction(() => {
      const updated = db.prepare(`
        UPDATE run_jobs SET cleanup_pending = 0, workspace_id = NULL WHERE run_id = ? AND workspace_id = ?
      `).run(job.run_id, job.workspace_id)
      if (!updated.changes) return
      db.prepare("UPDATE runs SET checkout_id = NULL WHERE id = ? AND checkout_id = ?").run(job.run_id, job.workspace_id)
      db.prepare("DELETE FROM checkouts WHERE id = ?").run(job.workspace_id)
      recordEvent(job.run_id, "Workspace cleaned")
    })
  }
}
