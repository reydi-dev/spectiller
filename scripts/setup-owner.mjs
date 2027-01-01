import { createHash, randomBytes } from "node:crypto"
import { db, transaction } from "../lib/db.ts"

const code = randomBytes(32).toString("base64url")
transaction(() => {
  if (db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
    throw new Error("An owner already exists. Sign in to manage project members.")
  }
  db.exec("DELETE FROM invitations WHERE project_id IS NULL")
  db.prepare("INSERT INTO invitations VALUES (?, NULL, 'owner', ?)").run(
    createHash("sha256").update(code).digest("hex"), Date.now() + 15 * 60_000,
  )
})
console.log("First owner code (single use, expires in 15 minutes):", code)
db.close()
