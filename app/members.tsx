"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import type { Role, User } from "@/lib/access"
import { useLanguage } from "./language"

export type Member = User & { role: Role }

export default function Members({ projectId, members }: { projectId: number; members: Member[] }) {
  const { fa, t } = useLanguage()
  const router = useRouter()
  const endpoint = `/api/projects/${projectId}/members`
  const [code, setCode] = useState("")
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function update(input: { role: string } | { user: number }) {
    setPending(true)
    setFailed(false)
    setCode("")
    try {
      const response = "role" in input
        ? await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) })
        : await fetch(`${endpoint}?user=${input.user}`, { method: "DELETE" })
      if (!response.ok) throw new Error()
      if (response.status === 201) setCode((await response.json()).code)
      else router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    update({ role: String(new FormData(event.currentTarget).get("role")) })
  }

  return <form onSubmit={submit}>
    <h2>{fa ? "اعضای پروژه" : "Project members"}</h2>
    {members.map(member => <div key={member.id} className="account">
      <span><bdi>{member.username}</bdi> · {t(member.role)}</span>
      {member.role !== "owner" && <button className="language" type="button" disabled={pending}
        onClick={() => update({ user: member.id })}>{fa ? "حذف" : "Remove"}</button>}
    </div>)}
    <label>{fa ? "نقش عضو جدید" : "New member role"}
      <select name="role" onChange={() => setCode("")} disabled={pending}>
        <option value="reviewer">{t("reviewer")}</option>
        <option value="contributor">{t("contributor")}</option>
      </select>
    </label>
    <button disabled={pending}>{fa ? "ساخت کد دعوت" : "Create invitation"}</button>
    {code && <div role="status">
      <p>{fa ? "این کد یک‌بارمصرف را خصوصی ارسال کنید. اعتبار آن ۲۴ ساعت است." :
        "Share this single-use code privately. It expires in 24 hours."}</p>
      <input aria-label={fa ? "کد دعوت" : "Invitation code"} dir="ltr" value={code} readOnly onFocus={e => e.target.select()} />
    </div>}
    {failed && <p role="alert">{fa ? "تغییر انجام نشد. صفحه را دوباره بارگذاری کنید." : "Update failed. Reload the page."}</p>}
  </form>
}
