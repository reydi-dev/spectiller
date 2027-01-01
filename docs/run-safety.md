# Preventing duplicate task runs

## Start and retry

SpecTiller accepts one active run per task. The browser generates an `Idempotency-Key` for each deliberate start and saves the original plan ID, estimate key and budget locally until the result is confirmed. If the response is lost, **Retry start request** resends those values, even after a page reload. **Start new run** creates a fresh key.

The [start endpoint](../app/api/projects/[id]/tasks/[taskId]/runs/route.ts) checks project access and locates the task. The [runner](../lib/runs.ts) checks for an existing request inside a SQLite transaction. A matching replay returns the original run and its current status, even after completion or a policy change. A new request must pass the current approval, permission and estimate checks. The [database](../lib/db.ts) enforces one active run per task and one run per task and request key.

| Request | Response |
| --- | --- |
| New valid start | 202 with a new run |
| Same key and original inputs | 200 with the existing run |
| Same key with different inputs, or another start while active | 409 |
| Missing or invalid key | 400 |

## Progress and interruption

The runner records the latest stage, usage and check results. **Cancel** persists the request before signalling the active process. A budget stop records the last reported usage and the reason. The task card shows the latest run. **Reported usage** retains earlier attempts and reasons. The run endpoint also accepts `?run=<id>` to retrieve a specific attempt within its task.

On Node.js startup, [recovery](../lib/run-progress.ts) checks the local process that owned each unfinished run. A stopped process leaves an interrupted run with its last stage, or a cancelled run if cancellation was requested. This releases the active slot and preserves history. The user must choose whether to start again. Older runs without stage information show an unknown stage.

This recovery assumes a single local host. [ATM-16](https://github.com/reydi-dev/spectiller/issues/16) covers durable workers and reconciliation after losing contact with a provider. A browser request key alone cannot guarantee a single provider charge.

## Verification

The local Daybreak test dropped a successful start response in Chrome, reloaded the page and retried the same request. The original run ID was returned and the run count stayed unchanged. Concurrent replays returned the same ID. Changing the budget with the same key was rejected. A separate start was cancelled and its reason remained available in history.

Stopping the test server during code editing and starting it again exposed the interrupted attempt at **Editing code**. A deliberate new run received a different ID. Changing the project policy blocked a new start using the previous approval.
