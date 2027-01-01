"use client"

import { useLanguage } from "./language"

import { useState } from "react"
import type { analyzeTask } from "@/lib/analysis"

type Report = ReturnType<typeof analyzeTask>

export default function TaskAnalysis({ projectId, taskId, readOnly }: { projectId: number; taskId: number; readOnly: boolean }) {
  const { t, fa } = useLanguage()
  const [depth, setDepth] = useState("focused")
  const [report, setReport] = useState<Report>()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState("")
  const endpoint = `/api/projects/${projectId}/analysis`

  async function analyze(refresh: boolean) {
    setPending(true)
    setMessage("")
    try {
      if (refresh) {
        const response = await fetch(endpoint, { method: "POST" })
        const data = await response.json()
        if (!response.ok) {
          setMessage(data.error)
          return
        }
        setMessage(data.changed ? "Default branch changed. Index updated." : "Repository indexed.")
      }
      const response = await fetch(`${endpoint}?task=${taskId}&depth=${depth}`, { cache: "no-store" })
      const data = await response.json()
      if (response.ok) setReport(data)
      else setMessage(data.error)
    } catch {
      setMessage("Could not reach the local server. Try again.")
    } finally {
      setPending(false)
    }
  }

  return <details>
    <summary>{t("Find relevant files")}</summary>
    <label>{t("Analysis depth")}
      <select value={depth} disabled={pending} onChange={event => {
        setDepth(event.target.value)
        setReport(undefined)
      }}>
        <option value="focused">{t("Focused")}</option>
        <option value="deep">{t("Deep · include related imports")}</option>
      </select>
    </label>
    <button disabled={pending} onClick={() => analyze(false)}>{t("Analyze indexed files")}</button>
    {!readOnly && <button disabled={pending} onClick={() => analyze(true)}>{pending ? t("Working…") : t("Refresh and analyze")}</button>}
    {message && <p role="status">{t(message)}</p>}
    {report && <>
      <small dir="ltr">{report.branch} · {report.revision}</small>
      <small>{t("Indexed")} {new Date(report.indexed_at).toLocaleString(fa ? "fa-IR" : "en-US")}</small>
      {report.evidence.map(file => <p key={file.path}>
        <a dir="ltr" href={file.url}>{file.path}</a> · {t(file.kind)}
        <small>{file.matched.join(", ") || t("Related import")}</small>
      </p>)}
      {report.missing.length > 0 && <p>{t("No matching evidence for")} {report.missing.map(t).join("، ")}.</p>}
    </>}
  </details>
}
