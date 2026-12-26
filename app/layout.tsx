import Link from "next/link"
import "./style.css"

export const metadata = { title: "AI Task Manager" }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en">
    <body>
      <header><Link href="/"><i aria-hidden="true">✓</i> AI Task Manager</Link></header>
      <main>{children}</main>
    </body>
  </html>
}
