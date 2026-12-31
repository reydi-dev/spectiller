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

export function LanguageProvider({ fa, children }: { fa: boolean; children: React.ReactNode }) {
  const router = useRouter()
  function switchLanguage() {
    document.cookie = `language=${fa ? "en" : "fa"}; Path=/; Max-Age=31536000; SameSite=Lax`
    router.refresh()
  }
  return <Language.Provider value={fa}>
    <header>
      <Link href="/" dir="ltr"><i aria-hidden="true">✓</i> SpecTiller</Link>
      <button className="language" lang={fa ? "en" : "fa"} onClick={switchLanguage}>
        {fa ? "English" : "فارسی"}
      </button>
    </header>
    {children}
  </Language.Provider>
}
