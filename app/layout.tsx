import { cookies } from "next/headers"
import { LanguageProvider } from "./language"
import "./style.css"

export const metadata = { title: "SpecTiller" }

export default async function Layout({ children }: { children: React.ReactNode }) {
  const fa = (await cookies()).get("language")?.value === "fa"
  return <html lang={fa ? "fa" : "en"} dir={fa ? "rtl" : "ltr"}>
    <body>
      <LanguageProvider fa={fa}><main>{children}</main></LanguageProvider>
    </body>
  </html>
}
