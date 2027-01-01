"use client"

import { useState } from "react"
import type { planFor } from "@/lib/plan"
import { useLanguage } from "./language"

type State = ReturnType<typeof planFor>
type Step = NonNullable<State["plan"]>["steps"][number]
const fields = { change: "Planned change", verification: "Verification", risk: "Risk" } as const

export default function TaskPlan({ projectId, taskId, readOnly, onApproval, onUsage }: {
  onUsage: () => void
  projectId: number; taskId: number; readOnly: boolean; onApproval: (id: number | null) => void
}) {
  const { t, fa } = useLanguage()
  const [state, setState] = useState<State>()
  const [steps, setSteps] = useState<Step[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const endpoint = `/api/projects/${projectId}/tasks/${taskId}/plan`
  const plan = state?.plan
  const edited = JSON.stringify(steps) !== JSON.stringify(plan?.steps ?? [])
  const blocked = steps.some(step => !state?.paths.find(file => file.path === step.path)?.allowed)

  async function load(action?: "propose" | "approve") {
    setPending(true)
    setError("")
    onApproval(null)
    try {
      const response = await fetch(endpoint, action ? {
        method: "POST", headers: { "Content-Type": "application/json", "Accept-Language": fa ? "fa" : "en" },
        body: JSON.stringify({ action, specId: state?.spec?.id, version: state?.version, planId: plan?.id ?? null,
          steps: action === "approve" ? steps : undefined }),
      } : { cache: "no-store" })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error)
        return
      }
      const next: State = data
      setState(next)
      setSteps(next.plan?.steps ?? [])
      if (next.plan?.approved && !next.plan.stale && !next.plan.blocked) onApproval(next.plan.id)
    } catch {
      setError("Could not load the plan. Try again.")
    } finally {
      if (action === "propose") onUsage()
      setPending(false)
    }
  }

  function edit(index: number, field: keyof Step, value: string) {
    onApproval(null)
    setSteps(steps.map((step, i) => i === index ? { ...step, [field]: value } : step))
  }

  return <details onToggle={event => {
    if (event.currentTarget.open && !edited && !pending) load()
  }}>
    <summary>{t("Implementation plan")}</summary>
    {state && !state.spec && <p>{t("Approve current criteria before planning.")}</p>}
    {state?.spec && <>
      <small>{t("Specification")} {state.spec.id} · {t("Project rules")} {state.version} · <bdi>{state.spec.revision.slice(0, 7)}</bdi></small>
      {plan && <p role="status">{t("Plan")} {plan.id} · {plan.author} · {
        t(plan.stale ? "Stale" : edited ? "Unsaved changes" : plan.approved ? "Approved" : "Draft")
      }</p>}
      {!readOnly && (!plan || plan.stale) && <button disabled={pending} onClick={() => load("propose")}>
        {t("Generate plan")}
      </button>}
      {plan && !plan.stale && steps.map((step, i) => {
        const file = state.paths.find(path => path.path === step.path)
        return <fieldset key={i} className="plan-step" disabled={pending || readOnly}>
          <legend dir="auto">{i + 1}. {state.spec?.criteria[i]}</legend>
          <label>{t("Affected file")}
            <select dir="ltr" value={step.path} onChange={event => edit(i, "path", event.target.value)}>
              {state.paths.map(path => <option key={path.path} value={path.path}>{path.path}</option>)}
            </select>
          </label>
          {file?.rules.map(rule => <div key={rule.pattern} className="rule">
            <bdi dir="ltr">{rule.pattern}</bdi> · {t(rule.category === "any" ? "Any category" : "Infrastructure only")}
            <p dir="auto">{rule.reason}</p>
            <small>{t(rule.approval === "review" ? "Technical review required" : "Explicit scope only")}</small>
          </div>)}
          {file?.rules.length && !file.allowed ? <p role="alert">{t("Request access in Project rules and task scope.")}</p> : null}
          {(Object.keys(fields) as (keyof typeof fields)[]).map(field => <label key={field}>{t(fields[field])}
            <textarea dir="auto" rows={2} maxLength={1500} value={step[field]}
              onChange={event => edit(i, field, event.target.value)} />
          </label>)}
        </fieldset>
      })}
      {!readOnly && plan && !plan.stale && <button onClick={() => load("approve")}
        disabled={pending || blocked || (plan.approved && !edited) || steps.some(step => Object.values(step).some(v => !v.trim()))}>
        {t("Approve plan")}
      </button>}
    </>}
    {pending && <p role="status">{t("Working…")}</p>}
    {error && <p role="alert">{t(error)}</p>}
    <button disabled={pending} onClick={() => load()}>{t("Refresh plan")}</button>
  </details>
}
