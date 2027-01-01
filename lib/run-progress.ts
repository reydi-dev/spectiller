import { db, transaction } from "./db"
import { PolicyError } from "./policy-error"

export function recordStage(id: string, stage: string) {
  const updated = db.prepare(`
    UPDATE run_progress SET stage = ?, updated_at = CURRENT_TIMESTAMP
    WHERE run_id = ? AND cancellation_requested = 0 AND interrupted = 0
      AND EXISTS (SELECT 1 FROM runs WHERE id = ? AND status IN ('queued','running'))
  `).run(stage, id, id)
  if (!updated.changes) throw new PolicyError("Run cancelled.")
}

export function requestCancellation(id: string) {
  return db.prepare(`
    UPDATE run_progress SET cancellation_requested = 1, updated_at = CURRENT_TIMESTAMP
    WHERE run_id = ? AND EXISTS (SELECT 1 FROM runs WHERE id = ? AND status IN ('queued','running'))
  `).run(id, id).changes > 0
}

function isAlive(pid: number) {
  try {
    // Signal zero checks liveness without sending a termination signal.
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH"
  }
}

export function recoverInterruptedRuns() {
  transaction(() => {
    const active = db.prepare(`
      SELECT r.id, r.task_id, p.worker_pid, p.cancellation_requested
      FROM runs r LEFT JOIN run_progress p ON p.run_id = r.id
      WHERE r.status IN ('queued','running')
    `).all() as { id: string; task_id: number; worker_pid: number | null; cancellation_requested: number | null }[]
    for (const run of active) {
      if (run.worker_pid && isAlive(run.worker_pid)) continue
      // Older local runs predate the progress table. Preserve their existing checks and usage.
      db.prepare(`
        INSERT INTO run_progress (run_id, task_id, request_key, worker_pid, stage)
        VALUES (?, ?, ?, 0, 'Unknown stage') ON CONFLICT(run_id) DO NOTHING
      `).run(run.id, run.task_id, "legacy:" + run.id)
      db.prepare("UPDATE run_progress SET interrupted = ?, updated_at = CURRENT_TIMESTAMP WHERE run_id = ?")
        .run(run.cancellation_requested ? 0 : 1, run.id)
      db.prepare("UPDATE runs SET status = ?, error = ? WHERE id = ?").run(
        run.cancellation_requested ? "cancelled" : "failed",
        run.cancellation_requested ? "Run cancelled." : "Server stopped during this run. Review before retrying.", run.id,
      )
    }
  })
}
