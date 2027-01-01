"use client"

import { useLanguage } from "./language"

import { useEffect, useState } from "react"
import type { Run } from "@/lib/db"

export default function TaskRun({ projectId, taskId, target, onStatus, readOnly, planId, budget, estimateKey }: {
  budget: number
  estimateKey: string | null
  planId: number | null
  readOnly: boolean
  projectId: number; taskId: number; target: string; onStatus: (status: Run["status"]) => void
}) {
  const endpoint = `/api/projects/${projectId}/tasks/${taskId}/runs`
  const { t } = useLanguage()
  const [run, setRun] = useState<Run | null>(null)
  const [pending, setPending] = useState(true)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState("")
  const active = run?.status === "queued" || run?.status === "running"
  const ready = planId && estimateKey && Number.isInteger(budget) && budget >= 1 && budget <= 12000

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" })
        if (!response.ok) throw new Error()
        const current: Run | null = await response.json()
        setRun(current)
        if (current) onStatus(current.status)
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
  }, [endpoint, active, onStatus])

  async function submit() {
    setPending(true)
    setError("")
    try {
      const response = await fetch(active ? `${endpoint}?run=${run.id}` : `${endpoint}?plan=${planId}`, {
        method: active ? "DELETE" : "POST",
        body: active ? undefined : JSON.stringify({ key: estimateKey, budget }),
      })
      if (!response.ok) {
        setError((await response.json()).error)
        return
      }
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
    <small><bdi dir="ltr">Daybreak · {target}</bdi></small>
    {!readOnly && !active && !planId && <small>{t("Open the implementation plan and confirm approval before starting.")}</small>}
    {!readOnly && <button disabled={pending || publishing || (!active && !ready)} onClick={submit}>
      {active ? t("Cancel") : t("Start")}
    </button>}
    {error && <p role="alert">{t(error)}</p>}
    {run && <>
      <p role="status">{t(run.status)} · <bdi dir="ltr">{run.model ?? "Codex"}</bdi> · {run.total_tokens ?? 0} {t("tokens")}</p>
      <small>{t("Run")} <bdi dir="ltr">{run.id}</bdi></small>
      {run.plan_id && <small>{t("Plan")} {run.plan_id} · {t("Specification")} {run.spec_id}</small>}
      {run.base_commit && <small>{t("Base commit")} <bdi dir="ltr">{run.base_commit}</bdi></small>}
      {run.error && <p role="alert">{t(run.error)}</p>}
      {run.checks.length > 0 && <section aria-label="Required checks">
        <h3>{t("Required checks")}</h3>
        {run.checks.map(check => <details key={check.name}>
          <summary>{t(check.name)} · {active && check.status === "skipped" ? t("pending") : t(check.status)}
            {check.exit_code !== null && ` · ${t("exit")} ${check.exit_code}`}
          </summary>
          <pre>{check.log || t("No output.")}</pre>
        </details>)}
      </section>}
      {run.status === "completed" && !run.checks.length && <p>{t("Checks were not recorded for this run.")}</p>}
      {run.diff && <details><summary>{t("View changes")}</summary><pre>{run.diff}</pre></details>}
      {run.pr_url ? <p><a href={run.pr_url}>{t("Open pull request on GitHub ↗")}</a></p> :
        !readOnly && run.status === "completed" && run.checks.length > 0 && run.checks.every(c => c.status === "passed") &&
        <button disabled={publishing} onClick={publish}>
          {publishing ? t("Publishing…") : t("Create draft PR")}
        </button>}
    </>}
  </>
}
