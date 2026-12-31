# ATM-14 · Reject malformed project IDs

Use the public [SpecTiller repository](https://github.com/reydi-dev/spectiller) at commit `335a3c646210bc50b6cdf625b015a6aa255c3a6b`. Use a disposable checkout with its own SQLite data. The browser running the agent must use a separate workspace.

## Task

**Title** · Reject malformed project IDs in the tasks API

**Description** · Accept only canonical positive decimal project IDs. Return 404 for malformed IDs on GET and POST without creating tasks. Preserve normal access to existing projects.

## Reproduce and verify

Use Node 24. Run `npm ci` in the clean checkout. Seed project 1 using the existing database initializer before starting the server.

```sh
node --input-type=module -e "import {db} from './lib/db.ts'; db.prepare('INSERT INTO projects VALUES (1, ?, ?, ?)').run('Demo', 'https://github.com/reydi-dev/spectiller', 'main')"
npm run dev -- --port 3139 --webpack
```

In another terminal, save the following as `check.mjs` outside the checkout. Run `node check.mjs` and `npm run typecheck` (the latter inside the checkout). Both must pass before publication.

```js
import assert from "node:assert/strict"

const tasks = id => `http://127.0.0.1:3139/api/projects/${id}/tasks`
const before = await fetch(tasks("1"))
assert.equal(before.status, 200)
const initial = await before.json()

for (const id of ["0x1", "1e0", "1.0", "01"]) {
  const read = await fetch(tasks(id))
  const write = await fetch(tasks(id), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Test", description: "Invalid project ID" }),
  })
  const after = await fetch(tasks("1"))
  assert.equal(after.status, 200)
  const count = (await after.json()).length
  console.log(id, read.status, write.status, count - initial.length)
  assert.deepEqual([read.status, write.status, count], [404, 404, initial.length])
}
```

At the base commit the first case failed with GET 200, POST 201 and one extra task. A temporary validation change yielded 404, 404 and zero additions for all four cases. The timed edit and rerun took 0.58 seconds with a warm server. This was an AI-assisted scripted trial, excluding investigation and setup. Human implementation time and model token counts were unavailable. For a manual baseline, time a developer from reading the task through verification and record any AI usage separately.

## Browser acceptance

1. Register the repository and create the task above. Capture the task ID and pinned commit.
2. Select Start once. Record the run ID, model, usage and changed files.
3. Verify both checks passed and open the draft PR from the task. Record its URL, branch, diff and check results. Confirm the base branch was untouched.
