"use client"

import { useEffect, useState } from "react"
import type { Run } from "@/lib/db"

export default function TaskRun({ projectId, taskId, target }: { projectId: number; taskId: number; target: string }) {
  const endpoint = `/api/projects/${projectId}/tasks/${taskId}/runs`
  const [run, setRun] = useState<Run | null>(null)
  const [pending, setPending] = useState(true)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState("")
  const active = run?.status === "queued" || run?.status === "running"

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" })
        if (!response.ok) throw new Error()
        const current: Run | null = await response.json()
        setRun(current)
        setPending(false)
        // Schedule the next poll only after the current request finishes.
        if (current?.status === "queued" || current?.status === "running") {
          timer = setTimeout(refresh, 1000)
        }
      } catch {
        if (!controller.signal.aborted) setError("Could not load the run. Reload the page.")
      }
    }
    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [endpoint, active])

  async function submit() {
    setPending(true)
    setError("")
    try {
      const response = await fetch(active ? `${endpoint}?run=${run.id}` : endpoint, {
        method: active ? "DELETE" : "POST",
      })
      if (!response.ok) throw new Error()
      if (!active) setRun(await response.json())
    } catch {
      setError("Could not update the run. Reload the page.")
    } finally {
      setPending(false)
    }
  }

  async function publish() {
    if (!run) return
    setPublishing(true)
    setError("")
    try {
      const response = await fetch(`${endpoint}?run=${run.id}`, { method: "PATCH" })
      const result = await response.json()
      if (!response.ok) setError(result.error)
      else setRun({ ...run, pr_url: result.url })
    } catch {
      setError("Could not reach the server. Retry the same run.")
    } finally {
      setPublishing(false)
    }
  }

  return <>
    <small>Daybreak · {target}</small>
    <button disabled={pending || publishing} onClick={submit}>{active ? "Cancel" : "Start"}</button>
    {error && <p role="alert">{error}</p>}
    {run && <>
      <p role="status">{run.status} · {run.model ?? "Codex"} · {run.total_tokens ?? 0} tokens</p>
      <small>Run {run.id}</small>
      {run.base_commit && <small>Base commit {run.base_commit}</small>}
      {run.error && <p role="alert">{run.error}</p>}
      {run.checks.length > 0 && <section aria-label="Required checks">
        <h3>Required checks</h3>
        {run.checks.map(check => <details key={check.name}>
          <summary>{check.name} · {active && check.status === "skipped" ? "pending" : check.status}
            {check.exit_code !== null && ` · exit ${check.exit_code}`}
          </summary>
          <pre>{check.log || "No output."}</pre>
        </details>)}
      </section>}
      {run.status === "completed" && !run.checks.length && <p>Checks were not recorded for this run.</p>}
      {run.diff && <details><summary>View changes</summary><pre>{run.diff}</pre></details>}
      {run.pr_url ? <p><a href={run.pr_url}>Open pull request on GitHub ↗</a></p> :
        run.status === "completed" && run.checks.length > 0 && run.checks.every(c => c.status === "passed") &&
        <button disabled={publishing} onClick={publish}>
          {publishing ? "Publishing…" : "Create draft PR"}
        </button>}
    </>}
  </>
}
