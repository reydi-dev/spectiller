"use client"

import { useState } from "react"
import type { AiCheck } from "@/lib/db"

export default function AiConnection({ projectId, lastCheck }: {
  projectId: number
  lastCheck?: AiCheck
}) {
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
    <p>Uses your local ChatGPT login and subscription limits.</p>
    <button disabled={pending} onClick={testConnection}>
      {pending ? "Testing…" : "Test AI connection"}
    </button>
    {error && <p role="alert">{error}</p>}
    {check && <p role="status">
      Last successful check · {check.model}<br />
      {check.total_tokens} tokens ({check.input_tokens} input, {check.output_tokens} output)
    </p>}
  </section>
}
