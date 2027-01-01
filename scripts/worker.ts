import { randomUUID } from "node:crypto"
import { setTimeout as sleep } from "node:timers/promises"
import { db } from "../lib/db"
import { claimJob, cleanupWorkspaces, recoverInterruptedRuns } from "../lib/run-progress"
import { executeRun } from "../lib/runs"

const owner = randomUUID()
const shutdown = new AbortController()
process.on("SIGINT", () => shutdown.abort())
process.on("SIGTERM", () => shutdown.abort())

async function work() {
  console.log("SpecTiller worker ready.")
  while (!shutdown.signal.aborted) {
    recoverInterruptedRuns()
    await cleanupWorkspaces()
    const id = claimJob(owner)
    if (!id) {
      await sleep(500)
      continue
    }
    await executeRun(id, owner, shutdown.signal)
    await cleanupWorkspaces()
  }
}

work().catch(() => {
  console.error("Worker stopped. Check local database and workspace access before restarting.")
  process.exitCode = 1
}).finally(() => db.close())
