"use client"

import { useLanguage } from "./language"

import { useState } from "react"
import type { AiCheck } from "@/lib/db"

export default function AiConnection({ projectId, lastCheck }: {
  projectId: number
  lastCheck?: AiCheck
}) {
  const { t } = useLanguage()
  const [check, setCheck] = useState(lastCheck)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function testConnection() {
    setPending(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/ai-check`, { method: "POST" })
      const data = await response.json()
      if (response.ok) setCheck(data)
      else setError(data.error)
    } catch {
      setError("Could not reach the local server. Try again.")
    } finally {
      setPending(false)
    }
  }

  return <section className="card">
    <h2>OpenAI Codex</h2>
    <p>{t("Uses your local ChatGPT login and subscription limits.")}</p>
    <button disabled={pending} onClick={testConnection}>
      {pending ? t("Testing…") : t("Test AI connection")}
    </button>
    {error && <p role="alert">{t(error)}</p>}
    {check && <p role="status">
      {t("Last successful check")} · <bdi dir="ltr">{check.model}</bdi><br />
      {check.total_tokens} {t("tokens")} ({check.input_tokens} {t("input")}, {check.output_tokens} {t("output")})
    </p>}
  </section>
}
