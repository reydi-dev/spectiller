"use client"

import { useLanguage } from "./language"

import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"

export default function CheckoutForm({ projectId }: { projectId: number }) {
  const router = useRouter()
  const { t } = useLanguage()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const commit = String(new FormData(form).get("commit")).trim()
    setPending(true)
    setError("")
    try {
      const response = await fetch(`/api/projects/${projectId}/checkouts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commit: commit || undefined }),
      })
      if (!response.ok) {
        setError((await response.json()).error)
        return
      }
      form.reset()
      router.refresh()
    } catch {
      setError("Could not reach the local server. Try again.")
    } finally {
      setPending(false)
    }
  }

  return <form onSubmit={submit}>
    <h2>{t("Prepare workspace")}</h2>
    <label>{t("Commit SHA (optional)")}
      <input dir="ltr" name="commit" placeholder={t("Latest default branch commit")} disabled={pending} />
    </label>
    {error && <p role="alert">{t(error)}</p>}
    <button disabled={pending}>{pending ? t("Preparing…") : t("Prepare workspace")}</button>
  </form>
}
