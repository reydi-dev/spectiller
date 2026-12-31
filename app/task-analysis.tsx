"use client"

import { useState } from "react"
import type { analyzeTask } from "@/lib/analysis"

type Report = ReturnType<typeof analyzeTask>

export default function TaskAnalysis({ projectId, taskId }: { projectId: number; taskId: number }) {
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
    <summary>Find relevant files</summary>
    <label>Analysis depth
      <select value={depth} disabled={pending} onChange={event => {
        setDepth(event.target.value)
        setReport(undefined)
      }}>
        <option value="focused">Focused</option>
        <option value="deep">Deep · include related imports</option>
      </select>
    </label>
    <button disabled={pending} onClick={() => analyze(false)}>Analyze indexed files</button>
    <button disabled={pending} onClick={() => analyze(true)}>{pending ? "Working…" : "Refresh and analyze"}</button>
    {message && <p role="status">{message}</p>}
    {report && <>
      <small>{report.branch} · {report.revision}</small>
      <small>Indexed {new Date(report.indexed_at).toLocaleString()}</small>
      {report.evidence.map(file => <p key={file.path}>
        <a href={file.url}>{file.path}</a> · {file.kind}
        <small>{file.matched.join(", ") || "Related import"}</small>
      </p>)}
      {report.missing.length > 0 && <p>No matching evidence for {report.missing.join(", ")}.</p>}
    </>}
  </details>
}
