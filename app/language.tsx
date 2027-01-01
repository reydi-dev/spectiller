"use client"

import { createContext, useContext } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { persian } from "./persian"

const Language = createContext(false)

export function useLanguage() {
  const fa = useContext(Language)
  return { fa, t: (text: string) => fa ? persian[text] ?? text : text }
}

export function LanguageProvider({ fa, username, children }: { fa: boolean; username?: string; children: React.ReactNode }) {
  const router = useRouter()
  function switchLanguage() {
    document.cookie = `language=${fa ? "en" : "fa"}; Path=/; Max-Age=31536000; SameSite=Lax`
    router.refresh()
  }
  return <Language.Provider value={fa}>
    <header>
      <Link href="/" dir="ltr"><i aria-hidden="true">✓</i> SpecTiller</Link>
      {username && <div className="account">
        <bdi>{username}</bdi>
        <button className="language" onClick={async () => {
          const response = await fetch("/api/session", { method: "DELETE" })
          if (response.ok) location.replace("/sign-in")
        }}>{fa ? "خروج" : "Sign out"}</button>
      </div>}
      <button className="language" lang={fa ? "en" : "fa"} onClick={switchLanguage}>
        {fa ? "English" : "فارسی"}
      </button>
    </header>
    {children}
  </Language.Provider>
}
