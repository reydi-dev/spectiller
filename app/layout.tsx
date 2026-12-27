import Link from "next/link"
import "./style.css"

export const metadata = { title: "SpecTiller" }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en">
    <body>
      <header><Link href="/"><i aria-hidden="true">✓</i> SpecTiller</Link></header>
      <main>{children}</main>
    </body>
  </html>
}
