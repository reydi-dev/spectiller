# ATM-14 · Clear stale project form errors

Use [SpecTiller](https://github.com/reydi-dev/spectiller) at [335a3c6](https://github.com/reydi-dev/spectiller/commit/335a3c646210bc50b6cdf625b015a6aa255c3a6b). Run the target in a disposable checkout with its own SQLite database, separate from the SpecTiller instance that runs the agent.

## Browser task

**Title** · Clear the old GitHub URL error when the user edits the project form

**Description** · On the Projects page, submit a project named Demo with https://example.com/repo. After the error appears, replace the URL with https://github.com/reydi-dev/spectiller. Clear the previous error immediately, preserve both fields and wait for an explicit submit. A second invalid submission must still show the error.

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
  await name.fill("Demo")
  await url.fill("https://example.com/repo")
  await submit.click()
  await alert.waitFor({ timeout: 10000 })
  await url.fill("https://github.com/reydi-dev/spectiller")
  await alert.waitFor({ state: "hidden", timeout: 2000 })
  assert.equal(await name.inputValue(), "Demo")
  assert.equal(await url.inputValue(), "https://github.com/reydi-dev/spectiller")
  await url.fill("https://example.com/repo")
  await submit.click()
  await alert.waitFor({ timeout: 10000 })
  console.log("PASS: stale error cleared, values retained, resubmission validated")
} finally {
  await browser.close()
}
```

## Baseline

Chrome reproduced the stale alert on the pinned commit. The assertion timed out after two seconds. A temporary React edit passed the same browser check and TypeScript. The scripted edit and browser rerun took 4.51 seconds, excluding setup, diagnosis and type checking. This was an AI-assisted trial. Human effort and model token counts were unavailable. For the manual comparison, record elapsed developer time from reading the task through verification and any AI usage separately.

## Final walkthrough

1. Register the target repository in SpecTiller and enter the task above. Record the task ID and pinned commit.
2. Select Start once. Capture the run ID, model, usage and changed files.
3. Confirm both checks passed. Open the linked draft PR and record its URL, branch, diff and check results. Verify the default branch was untouched.
