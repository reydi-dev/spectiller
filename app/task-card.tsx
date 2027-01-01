"use client"

import { useId, useRef, useState } from "react"
import type { Run, Task } from "@/lib/db"
import { useLanguage } from "./language"
import TaskAnalysis from "./task-analysis"
import TaskReview from "./task-review"
import TaskRun from "./task-run"
import TaskPlan from "./task-plan"
import TaskUsage from "./task-usage"
import TaskTranslation from "./task-translation"
import { TaskScope } from "./project-rules"
import type { lastReview } from "@/lib/review"
import type { getSpec } from "@/lib/spec"

type Details = { review: ReturnType<typeof lastReview>; spec: ReturnType<typeof getSpec> }

export default function TaskCard({ task, projectId, target, archived, initialStatus, readOnly }: {
  readOnly: boolean
  task: Task
  projectId: number
  target?: string
  archived: boolean
  initialStatus?: Run["status"]
}) {
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [details, setDetails] = useState<Details>()
  const [error, setError] = useState(false)
  const [status, setStatus] = useState(initialStatus)
  const [planId, setPlanId] = useState<number | null>(null)
  const [planKey, setPlanKey] = useState(0)
  const [budget, setBudget] = useState("12000")
  const [estimateKey, setEstimateKey] = useState<string | null>(null)
  const [usageVersion, setUsageVersion] = useState(0)

  function refreshUsage() {
    setUsageVersion(version => version + 1)
  }

  function invalidatePlan() {
    setPlanId(null)
    setPlanKey(key => key + 1)
    refreshUsage()
  }

  async function open() {
    dialog.current?.showModal()
    if (details) return
    setError(false)
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks/${task.id}/review?details=1`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error()
      setDetails(await response.json())
    } catch {
      setError(true)
    }
  }

  return <article>
    <button className="task-card" aria-haspopup="dialog" onClick={open}>
      <span className="task-title" dir="auto">{task.title}</span>
      {archived ? <span className="task-state">{t("Archived")}</span> :
        status && <span className="task-state" data-status={status}>{t(status)}</span>}
      <span className="task-chevron" aria-hidden="true">›</span>
    </button>
    <dialog ref={dialog} className="task-dialog" aria-labelledby={titleId}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close()
      }}>
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id={titleId} dir="auto">{task.title}</h2>
          <button className="dialog-close" aria-label={t("Close")} onClick={() => dialog.current?.close()}>×</button>
        </div>
        <p dir="auto">{task.description}</p>
        {error && <p role="alert">{t("Could not load the task. Reopen it to retry.")}</p>}
        {!details && !error && <p role="status">{t("Loading…")}</p>}
        {/* Keep visited forms mounted so closing the dialog preserves unsaved edits. */}
        {details && <div className="task-actions">
          {!readOnly && <TaskTranslation projectId={projectId} taskId={task.id} onUsage={refreshUsage} />}
          <TaskAnalysis projectId={projectId} taskId={task.id} readOnly={readOnly} />
          <TaskReview projectId={projectId} taskId={task.id} previous={details.review} spec={details.spec}
            readOnly={readOnly} onChange={invalidatePlan} />
          <TaskScope projectId={projectId} taskId={task.id} />
          <TaskPlan key={planKey} projectId={projectId} taskId={task.id} readOnly={readOnly}
            onApproval={setPlanId} onUsage={refreshUsage} />
          <TaskUsage projectId={projectId} taskId={task.id} planId={target ? planId : null}
            status={status} budget={budget} setBudget={setBudget} onEstimate={setEstimateKey} version={usageVersion} />
          {target && <TaskRun projectId={projectId} taskId={task.id} target={target} onStatus={setStatus}
            readOnly={readOnly} planId={planId} budget={Number(budget)} estimateKey={estimateKey} />}
          {archived && <small>{t("Previous demo · Archived")}</small>}
        </div>}
      </div>
    </dialog>
  </article>
}
