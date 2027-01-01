"use client"

import { useState } from "react"
import { useLanguage } from "./language"

export default function TaskTranslation({ projectId, taskId, onUsage }: {
  projectId: number; taskId: number; onUsage: () => void
}) {
  const { fa, t } = useLanguage()
  const [lines, setLines] = useState<string[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  if (!fa) return null

  async function translate() {
    setPending(true)
    setError(false)
    try {
      const response = await fetch(`/api/projects/${projectId}/tasks/${taskId}/translation`, { method: "POST" })
      if (!response.ok) throw new Error()
      setLines((await response.json()).lines)
    } catch {
      setError(true)
    } finally {
      onUsage()
      setPending(false)
    }
  }

  return <details>
    <summary>{t("Persian translation")}</summary>
    <button disabled={pending} onClick={translate}>{t(pending ? "Translating…" : "Translate to Persian")}</button>
    {error && <p role="alert">{t("Could not translate this text. Try again.")}</p>}
    {lines.map((line, i) => <p key={i} dir="auto">{line}</p>)}
  </details>
}
