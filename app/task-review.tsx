"use client"

import { useLanguage } from "./language"

import { useState } from "react"
import TaskSpec from "./task-spec"
import type { getSpec } from "@/lib/spec"
import type { lastReview } from "@/lib/review"

type Report = ReturnType<typeof lastReview>

export default function TaskReview({ projectId, taskId, previous, spec, readOnly, onChange }: {
  onChange: () => void
  readOnly: boolean
  projectId: number; taskId: number; previous: Report; spec: ReturnType<typeof getSpec>
}) {
  const { t, fa } = useLanguage()
  const [report, setReport] = useState(previous)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function review() {
    setPending(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks/${taskId}/review`, { method: "POST", headers: { "Accept-Language": fa ? "fa" : "en" } })
      const data = await response.json()
      if (response.ok) {
        setReport(data)
        onChange()
      }
      else setError(data.error)
    } catch {
      setError("Could not reach the local server. Try again.")
    } finally {
      setPending(false)
    }
  }

  return <section aria-label="Task review">
    {!readOnly && <button disabled={pending} onClick={review}>{pending ? t("Reviewing…") : t("Review task")}</button>}
    {error && <p role="alert">{t(error)}</p>}
    {report && <details open>
      <summary>{t("Review")} · <bdi dir="ltr">{report.revision.slice(0, 7)}</bdi></summary>
      <p>{t(report.review.summary)}</p>
      {(["questions", "blockers"] as const).map(group => report.review[group].length > 0 &&
        <div key={group}>
          <h3>{group === "questions" ? t("Questions") : t("Blockers")}</h3>
          {report.review[group].map((item, index) => <div key={index}>
            {group === "blockers" && item.text}
            <details>
              <summary>{t("Technical evidence")}</summary>
              <a dir="ltr" href={item.url}>{item.location}</a>
            </details>
          </div>)}
        </div>)}
      {report.review.missing.map((entry, index) => <div key={index}>{t("Missing evidence")} · {t(entry)}</div>)}
      {readOnly ? <section>
        {report.review.questions.map(({ text }, i) => <p key={i}>{text}</p>)}
        {spec && <>
          <h3>{t("Version")} {spec.id} · {t(spec.stale ? "Stale" : spec.approved ? "Approved" : "Draft")}</h3>
          {spec.answers.map(({ answer }, i) => <p key={i}>{answer}</p>)}
          <ul>{spec.criteria.map((line, i) => <li key={i}>{line}</li>)}</ul>
        </>}
      </section> : <TaskSpec key={report.id} projectId={projectId} taskId={taskId} review={report} initial={spec} onChange={onChange} />}
      {report.model && <small><bdi dir="ltr">{report.model}</bdi> · {report.totalTokens} {t("tokens")} · {
        report.costUsd === null ? t("Subscription cost unavailable") : `$${report.costUsd}`
      }</small>}
    </details>}
  </section>
}
