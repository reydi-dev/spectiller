"use client"

import { useEffect, useState } from "react"
import { useLanguage } from "./language"
import type { usageFor } from "@/lib/usage"

type Report = ReturnType<typeof usageFor>
type Estimate = NonNullable<Report["estimate"]>

function price(value: number | null) {
  return value === null ? "" : ` · $${value.toFixed(5)}`
}

function Range({ estimate }: { estimate: Estimate }) {
  const { t } = useLanguage()
  const { low, high } = estimate
  return <>
    <p><bdi dir="ltr">{estimate.model}</bdi> · {t("Plan")} {estimate.planId}</p>
    <p>{t("Input")} <bdi>{low.input}–{high.input}</bdi> · {t("Output")} <bdi>{low.output}–{high.output}</bdi></p>
    <strong>{t("Estimate")} <bdi>{low.input + low.output}–{high.input + high.output}</bdi> {t("tokens")}</strong>
    {low.usd !== null && high.usd !== null && <small>{t("Estimated cost")} <bdi dir="ltr">
      ${low.usd.toFixed(5)}–${high.usd.toFixed(5)}
    </bdi></small>}
  </>
}

export default function TaskUsage({ projectId, taskId, planId, status, budget, setBudget, onEstimate, version }: {
  version: number
  projectId: number; taskId: number; planId: number | null; status?: string
  budget: string; setBudget: (value: string) => void; onEstimate: (key: string | null) => void
}) {
  const { t } = useLanguage()
  const [report, setReport] = useState<Report>()
  const [error, setError] = useState("")
  const [refresh, setRefresh] = useState(0)
  const endpoint = `/api/projects/${projectId}/tasks/${taskId}/usage${planId ? '?plan=' + planId : ''}`

  useEffect(() => {
    const controller = new AbortController()
    onEstimate(null)
    setReport(undefined)
    setError("")
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" })
        const data = await response.json()
        if (controller.signal.aborted) return
        if (!response.ok) return setError(data.error)
        setReport(data)
        onEstimate(data.estimate?.key ?? null)
      } catch {
        if (!controller.signal.aborted) setError("Could not load usage. Try again.")
      }
    }
    void load()
    return () => controller.abort()
  }, [endpoint, status, refresh, onEstimate, version])

  const estimate = report?.estimate
  return <section aria-label={t("Task usage")} className="task-usage">
    <h3>{t("Task usage")}</h3>
    {error && <p role="alert">{t(error)}</p>}
    {report && <>
      {estimate && <>
        <Range estimate={estimate} />
        <small>{t("One to two edit and check cycles. Longer responses and more iterations increase usage.")}</small>
        <small>{t("Request size")} {estimate.requestBytes} · {t("Source size")} {estimate.sourceBytes} {t("bytes")}
          {estimate.fallback && ` · ${t("Assumed size")}`}</small>
        <label>{t("Token budget per run")}
          <input type="number" dir="ltr" min={1} max={12000} step={1} value={budget}
            onChange={event => setBudget(event.target.value)} />
        </label>
        <small>{t("Stops at the next usage report. Actual usage may exceed the budget.")}</small>
        {Number(budget) < estimate.low.input + estimate.low.output &&
          <p role="status">{t("Budget is below the estimated range.")}</p>}
      </>}
      <details>
        <summary>{t("Reported usage")} · {report.total.total} {t("tokens")}</summary>
        {(["analysis", "execution", "total"] as const).map(key => {
          const value = report[key]
          return <p key={key}>{t(key)} · {value.total} {t("tokens")}<bdi dir="ltr">{price(value.usd)}</bdi>
            {value.missing > 0 && <small>{t("Missing usage reports")} · {value.missing}</small>}
          </p>
        })}
        {report.attempts.map(run => <div key={run.id} className="rule">
          <small>{t("Run")} <bdi dir="ltr">{run.id}</bdi> · {t(run.status)}</small>
          {run.stage && <small>{t("Last stage")} · {t(run.stage)}</small>}
          {run.error && <p>{t(run.error)}</p>}
          {run.estimate && <><Range estimate={run.estimate} />
            <small>{t("Token budget per run")} · {run.estimate.budget}</small></>}
          <p>{t("Reported usage")} · {run.total ?? t("Unavailable")} {t("tokens")}<bdi dir="ltr">{price(run.usd)}</bdi></p>
          {run.input !== null && run.output !== null && <small>{t("Input")} {run.input} · {t("Output")} {run.output}</small>}
        </div>)}
      </details>
      <small>{t(estimate?.price || report.total.usd !== null
        ? "Dollar values use configured rates and are not invoices."
        : "Subscription cost unavailable")}</small>
    </>}
    <button type="button" onClick={() => setRefresh(value => value + 1)}>{t("Refresh usage")}</button>
  </section>
}
