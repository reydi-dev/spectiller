"use client"

import { useState } from "react"
import type { lastReview } from "@/lib/review"

type Report = ReturnType<typeof lastReview>

export default function TaskReview({ projectId, taskId, previous }: {
  projectId: number; taskId: number; previous: Report
}) {
  const [report, setReport] = useState(previous)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function review() {
    setPending(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks/${taskId}/review`, { method: "POST" })
      const data = await response.json()
      if (response.ok) setReport(data)
      else setError(data.error)
    } catch {
      setError("Could not reach the local server. Try again.")
    } finally {
      setPending(false)
    }
  }

  return <section aria-label="Task review">
    <button disabled={pending} onClick={review}>{pending ? "Reviewing…" : "Review task"}</button>
    {error && <p role="alert">{error}</p>}
    {report && <details open>
      <summary>Review · {report.revision.slice(0, 7)}</summary>
      <p>{report.review.summary}</p>
      {(["questions", "blockers"] as const).map(group => report.review[group].length > 0 &&
        <div key={group}>
          <h3>{group === "questions" ? "Questions" : "Blockers"}</h3>
          {report.review[group].map((item, index) => <div key={index}>
            {item.text}
            <details>
              <summary>Technical evidence</summary>
              <a href={item.url}>{item.location}</a>
            </details>
          </div>)}
        </div>)}
      {report.review.missing.map((entry, index) => <div key={index}>Missing evidence · {entry}</div>)}
      {report.model && <small>{report.model} · {report.totalTokens} tokens · {
        report.costUsd === null ? "Subscription cost unavailable" : `$${report.costUsd}`
      }</small>}
    </details>}
  </section>
}
