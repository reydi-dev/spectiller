# ATM-14 · Clear stale project form errors

Use [SpecTiller](https://github.com/reydi-dev/spectiller) at [335a3c6](https://github.com/reydi-dev/spectiller/commit/335a3c646210bc50b6cdf625b015a6aa255c3a6b). Run the target in a disposable checkout with its own SQLite database, separate from the SpecTiller instance that runs the agent.

## Browser task

**Title** · Clear the old GitHub URL error when the user edits the project form

**Description** · On the Projects page, submit a project named Demo with https://example.com/repo. Renaming the project to Demo 2 must keep the URL error visible. Replacing the URL with https://github.com/reydi-dev/spectiller must clear the error, preserve both fields and send no POST until explicit submission. A second invalid submission must still show the error.

## Required checks

Use Node 24 and Google Chrome. In the target checkout run `npm ci`, then `npm run dev -- --port 3139 --webpack`. In a separate temporary directory run `npm install playwright-core@1.66.1` and save the script below as `check.mjs`. Run `node check.mjs` there and `npm run typecheck` in the checkout. Both must pass. Keep the browser check outside the agent's writable checkout.

```js
import { chromium } from "playwright-core"
import assert from "node:assert/strict"

const browser = await chromium.launch({ channel: "chrome" })
try {
  const page = await browser.newPage()
  await page.goto("http://127.0.0.1:3139/", { waitUntil: "networkidle" })
  const name = page.getByLabel("Project name")
  const url = page.getByLabel("Public GitHub URL")
  const alert = page.getByRole("alert").filter({ hasText: "Enter a GitHub URL" })
  const submit = page.getByRole("button", { name: "Create project" })
  const posts = []
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/projects") {
      posts.push(request.postDataJSON())
    }
  })
  await name.fill("Demo")
  await url.fill("https://example.com/repo")
  await submit.click()
  await alert.waitFor({ timeout: 10000 })
  assert.equal(posts.length, 1)
  await name.fill("Demo 2")
  assert.equal(await alert.isVisible(), true, "Renaming must preserve the URL error")
  await url.fill("https://github.com/reydi-dev/spectiller")
  await alert.waitFor({ state: "hidden", timeout: 2000 })
  assert.equal(await name.inputValue(), "Demo 2")
  assert.equal(await url.inputValue(), "https://github.com/reydi-dev/spectiller")
  assert.equal(posts.length, 1, "Editing must not submit the form")
  await url.fill("https://example.com/repo")
  await submit.click()
  await alert.waitFor({ timeout: 10000 })
  assert.equal(posts.length, 2)
  assert.equal(posts[1].repository, "https://example.com/repo")
  console.log("PASS: field-specific errors, explicit submission and retained values")
} finally {
  await browser.close()
}
```

## Baseline

Chrome reproduced the stale alert on the pinned commit. A form-wide reset failed the rename check. A temporary field-specific reset passed the browser check and TypeScript.

The assisted baseline covers one Codex session. The user confirmed two behavior decisions (preserve the error on rename and avoid automatic submission). Codex performed all edits and checks. The scripted edit and both checks took 8.20 seconds on a warm server, excluding setup, diagnosis and review. Human minutes and model token totals were unavailable. This is a comparison of manual actions and execution time. For a human-only comparison, time a developer from reading the task through verification and record any AI usage separately.

## Final walkthrough

1. Register the target repository in SpecTiller and enter the task above. Record the task ID and pinned commit.
2. Select Start once. Capture the run ID, model, usage and changed files.
3. Confirm both checks passed. Open the linked draft PR and record its URL, branch, diff and check results. Verify the default branch was untouched.
