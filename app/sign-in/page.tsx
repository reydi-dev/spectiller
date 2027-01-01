"use client"

import { useState, type FormEvent } from "react"
import { useLanguage } from "../language"

export default function SignIn() {
  const { fa } = useLanguage()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      })
      if (response.ok) return location.replace("/")
      setError(fa ? "نام کاربری، رمز عبور یا کد دعوت را بررسی کنید." : "Check your username, password or invitation code.")
    } catch {
      setError(fa ? "اتصال به سرور برقرار نشد." : "Could not reach the server.")
    }
    setPending(false)
  }

  return <form className="sign-in" onSubmit={submit}>
    <h1>{fa ? "ورود" : "Sign in"}</h1>
    <label>{fa ? "نام کاربری (۳ تا ۴۸ نویسهٔ انگلیسی)" : "Username (3–48 letters, digits, dots, hyphens or underscores)"}
      <input name="username" dir="ltr" autoComplete="username" required pattern={"[a-zA-Z0-9._\\-]{3,48}"} />
    </label>
    <label>{fa ? "رمز عبور (حداقل ۱۲ نویسه)" : "Password (12 characters minimum)"}
      <input type="password" name="password" autoComplete="current-password" minLength={12} maxLength={256} required />
    </label>
    <label>{fa ? "کد دعوت یا راه‌اندازی مالک" : "Invitation or owner setup code"}
      <input name="code" dir="ltr" autoComplete="off" />
    </label>
    <p>{fa ? "برای ساخت حساب یا عضویت در پروژه‌ای جدید، کد را وارد کنید. برای ورود معمولی آن را خالی بگذارید." :
      "Enter a code to create an account or join a new project. Leave it blank for regular sign-in."}</p>
    {error && <p role="alert">{error}</p>}
    <button disabled={pending}>{fa ? "ورود" : "Sign in"}</button>
  </form>
}
