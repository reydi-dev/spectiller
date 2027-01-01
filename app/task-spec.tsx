"use client"

import { useLanguage } from "./language"

import { useState } from "react"
import type { lastReview } from "@/lib/review"
import type { getSpec } from "@/lib/spec"

type Spec = ReturnType<typeof getSpec>

export default function TaskSpec({ projectId, taskId, review, initial, onChange }: {
  onChange: () => void
  projectId: number; taskId: number; review: NonNullable<ReturnType<typeof lastReview>>; initial: Spec
}) {
  const { t, fa } = useLanguage()
  const [spec, setSpec] = useState(initial)
  const [answers, setAnswers] = useState(() => review.review.questions.map(({ text }) =>
    initial?.answers.find(item => item.question === text)?.answer ?? ""))
  const [criteria, setCriteria] = useState(initial?.criteria.join("\n") ?? "")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const changed = !spec || spec.reviewId !== review.id || spec.stale ||
    answers.some((answer, i) => answer.trim() !== spec.answers[i]?.answer)
  const edited = criteria !== spec?.criteria.join("\n")

  async function save(action: "propose" | "approve") {
    setPending(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks/${taskId}/spec`, {
        method: "POST", headers: { "Content-Type": "application/json", "Accept-Language": fa ? "fa" : "en" },
        body: JSON.stringify({ action, reviewId: review.id, specId: spec?.id ?? null,
          answers, criteria: criteria.split("\n").filter(line => line.trim()) }),
      })
      const result = await response.json()
      if (!response.ok) {
        setError(result.error)
        return
      }
      setSpec(result)
      onChange()
      setCriteria(result.criteria.join("\n"))
    } catch {
      setError("Could not save the specification. Reload and retry.")
    } finally {
      setPending(false)
    }
  }

  return <section aria-label="Acceptance criteria">
    {review.review.questions.map(({ text }, i) => <label key={i}>
      {text}
      <textarea dir="auto" rows={2} disabled={pending} value={answers[i]} onChange={event => {
        const value = event.target.value
        setAnswers(current => current.map((answer, index) => index === i ? value : answer))
      }} />
    </label>)}
    {spec && <p role="status">{t("Version")} {spec.id} · {spec.stale || spec.reviewId !== review.id
      ? t("Stale") : changed || edited ? t("Unsaved changes") : spec.approved ? t("Approved") : t("Draft")}</p>}
    {review.model && !review.review.blockers.length && <button
      disabled={pending || answers.some(answer => !answer.trim())} onClick={() => save("propose")}>
      {pending ? t("Working…") : t("Generate criteria")}
    </button>}
    {spec && <>
      <label>{t("Acceptance criteria · one per line")}
        <textarea dir="auto" rows={6} disabled={pending || changed} value={criteria}
          onChange={event => setCriteria(event.target.value)} />
      </label>
      <button disabled={pending || changed || !criteria.trim() || (spec.approved && !edited)}
        onClick={() => save("approve")}>{t("Approve criteria")}</button>
    </>}
    {error && <p role="alert">{t(error)}</p>}
  </section>
}
