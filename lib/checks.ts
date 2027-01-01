import { spawn } from "node:child_process"
import { once } from "node:events"
import { db } from "./db"
import { recordStage, recordEvent } from "./run-progress"

export const requiredChecks = ["Dependencies", "TypeScript", "Forecast"] as const
type Name = typeof requiredChecks[number]
type Result = { status: "passed" | "failed"; exitCode: number | null; log: string }

function command(cwd: string, executable: string, args: string[], signal: AbortSignal) {
  signal.throwIfAborted()
  const child = spawn(executable, args, {
    cwd, detached: true, stdio: ["ignore", "pipe", "pipe"],
    env: {
      PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "development",
      NEXT_TELEMETRY_DISABLED: "1", npm_config_userconfig: "/dev/null",
    },
  })
  let log = ""
  const capture = (chunk: Buffer) => { log = (log + chunk.toString()).slice(-4000) }
  child.stdout.on("data", capture)
  child.stderr.on("data", capture)
  const stop = () => {
    if (!child.pid) return
    // Stop the whole process group so npm cannot leave a preview server running.
    try { process.kill(-child.pid, "SIGKILL") } catch { /* Already exited. */ }
  }
  signal.addEventListener("abort", stop, { once: true })
  const done = once(child, "close").then(([exitCode]): Result => ({
    status: exitCode === 0 ? "passed" : "failed", exitCode,
    log: signal.aborted ? "Command stopped or timed out." : exitCode === 0 ? "Check passed." : "Check failed.",
  })).catch((): Result => ({
    status: "failed", exitCode: null, log: "Could not start the command.",
  })).finally(() => signal.removeEventListener("abort", stop))
  return { done, stop, log: () => log }
}

async function forecast(cwd: string, signal: AbortSignal): Promise<Result> {
  const server = command(cwd, process.execPath, [
    "node_modules/next/dist/bin/next", "dev", "--webpack", "-H", "127.0.0.1", "-p", "3139",
  ], signal)
  try {
    // Wait for this preview to bind its port before launching Chrome.
    while (!server.log().includes("Ready in")) {
      const stopped = await Promise.race([server.done, new Promise(resolve => setTimeout(resolve, 100))])
      if (stopped) return { status: "failed", exitCode: null, log: "Preview failed to start." }
    }
    return await command(cwd, "npm", ["run", "check:forecast"], signal).done
  } finally {
    server.stop()
    await server.done
  }
}

export async function verifyRun(id: string, cwd: string, signal: AbortSignal) {
  const record = db.prepare(`
    UPDATE run_checks SET status = ?, exit_code = ?, log = ? WHERE run_id = ? AND name = ?
  `)
  async function check(name: Name, run: (signal: AbortSignal) => Promise<Result>) {
    signal.throwIfAborted()
    recordStage(id, name)
    const timeout = AbortSignal.timeout(45_000)
    const result = await run(AbortSignal.any([signal, timeout]))
    if (timeout.aborted) result.log = "Timed out after 45 seconds."
    record.run(result.status, result.exitCode, result.log, id, name)
    recordEvent(id, result.status)
    signal.throwIfAborted()
    return result.status === "passed"
  }
  const installed = await check("Dependencies", stop =>
    command(cwd, "npm", ["ci", "--ignore-scripts", "--no-audit", "--prefer-offline"], stop).done)
  if (!installed) return false
  const types = await check("TypeScript", stop => command(cwd, "npm", ["run", "typecheck"], stop).done)
  const browser = await check("Forecast", stop => forecast(cwd, stop))
  return types && browser
}
