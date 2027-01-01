"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import type { policyFor, taskPolicy } from "@/lib/policy"
import type { Role } from "@/lib/access"
import { useLanguage } from "./language"

type Policy = ReturnType<typeof policyFor>
type Scope = ReturnType<typeof taskPolicy> & { role: Role; userId: number }

function Rules({ policy, remove }: { policy: Policy; remove?: (pattern: string) => void }) {
  const { t } = useLanguage()
  return <>
    <small>{t("Version")} {policy.version}</small>
    {policy.rules.map(rule => <div key={rule.pattern} className="rule">
      <strong dir="ltr">{rule.pattern}</strong>
      <p dir="auto">{rule.reason}</p>
      <small>{t(rule.category === "any" ? "Any category" : "Infrastructure only")} · {
        t(rule.approval === "review" ? "Technical review required" : "Explicit scope only")
      }</small>
      {remove && <button type="button" onClick={() => remove(rule.pattern)}>{t("Remove rule")}</button>}
    </div>)}
  </>
}

async function save(endpoint: string, input: object) {
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

export function ProjectRules({ projectId, policy, owner }: { projectId: number; policy: Policy; owner: boolean }) {
  const router = useRouter()
  const { t } = useLanguage()
  const [message, setMessage] = useState("")
  const [pending, setPending] = useState(false)
  async function update(input: object, form?: HTMLFormElement) {
    setPending(true)
    setMessage("")
    try {
      await save(`/api/projects/${projectId}/rules`, { ...input, version: policy.version })
      form?.reset()
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Reload the page.")
    } finally {
      setPending(false)
    }
  }

  return <details className="card">
    <summary>{t("Project rules")} · {policy.rules.length}</summary>
    <Rules policy={policy} remove={owner && !pending ? pattern => update({ action: "remove", pattern }) : undefined} />
    {owner && <form onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      update({ action: "save", ...Object.fromEntries(new FormData(form)) }, form)
    }}>
      <p>{t("Saving or removing a rule invalidates previous permissions.")}</p>
      <label>{t("File or directory pattern")}
        <input required name="pattern" dir="ltr" placeholder="src/ui/**" maxLength={515} />
      </label>
      <label>{t("Allowed tasks")}
        <select name="category"><option value="infrastructure">{t("Infrastructure only")}</option>
          <option value="any">{t("Any category")}</option></select>
      </label>
      <label>{t("Approval")}
        <select name="approval"><option value="review">{t("Technical review required")}</option>
          <option value="scope">{t("Explicit scope only")}</option></select>
      </label>
      <label>{t("Why protect this path?")}
        <textarea required name="reason" maxLength={500} rows={2} dir="auto" />
      </label>
      <button disabled={pending}>{t("Save rule")}</button>
    </form>}
    {message && <p role="alert">{t(message)}</p>}
  </details>
}

export function TaskScope({ projectId, taskId }: { projectId: number; taskId: number }) {
  const { t } = useLanguage()
  const [state, setState] = useState<Scope>()
  const [message, setMessage] = useState("")
  const [pending, setPending] = useState(false)
  const endpoint = `/api/projects/${projectId}/tasks/${taskId}/scope`

  async function update(input?: object, form?: HTMLFormElement) {
    setMessage("")
    setPending(true)
    try {
      if (input) {
        setState(await save(endpoint, input))
        form?.reset()
      } else {
        const response = await fetch(endpoint, { cache: "no-store" })
        if (!response.ok) throw new Error("Reload the page.")
        setState(await response.json())
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Reload the page.")
    } finally {
      setPending(false)
    }
  }

  function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    update({ action: "request", version: state?.version, specId: state?.specId,
      ...Object.fromEntries(new FormData(form)) }, form)
  }

  return <details onToggle={event => { if (event.currentTarget.open) update() }}>
    <summary>{t("Project rules and task scope")}</summary>
    {state && <>
      <Rules policy={state} />
      {state.changes.map(change => <div className="rule" key={change.id}>
        <strong dir="ltr">{change.path}</strong>
        <p dir="auto">{change.impact}</p>
        <small>{t(change.category)} · {t("Version")} {change.spec_id} · <bdi>{change.revision.slice(0, 7)}</bdi> · {change.author} · {
          t(change.status)
        } {change.reviewer && <bdi>· {change.reviewer}</bdi>}</small>
        {change.status === "Pending review" && state.role !== "contributor" && state.userId !== change.author_id &&
          <div className="account">
            <button disabled={pending} onClick={() => update({ action: "decide", id: change.id, approved: true })}>
              {t("Approve change")}
            </button>
            <button disabled={pending} onClick={() => update({ action: "decide", id: change.id, approved: false })}>
              {t("Reject change")}
            </button>
          </div>}
      </div>)}
      {state.role !== "reviewer" && state.rules.length > 0 && (state.specId ?
        <form onSubmit={request}>
          <p>{t("Prefer a local change. Request access only if the shared file must change.")}</p>
          <label>{t("Exact file path")}<input name="path" dir="ltr" required maxLength={512} /></label>
          <label>{t("Task category")}<select name="category">
            <option value="feature">{t("feature")}</option>
            <option value="infrastructure">{t("infrastructure")}</option>
          </select></label>
          <label>{t("Impact and why a local change is insufficient")}
            <textarea required name="impact" dir="auto" maxLength={500} rows={2} />
          </label>
          <button disabled={pending}>{t("Request access")}</button>
        </form> : <p>{t("Approve the current criteria before requesting access.")}</p>)}
    </>}
    {message && <p role="alert">{t(message)}</p>}
    <button disabled={pending} onClick={() => update()}>{t("Refresh rules")}</button>
  </details>
}
