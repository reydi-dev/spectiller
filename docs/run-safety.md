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

The [worker](../scripts/worker.ts) polls SQLite and claims the oldest queued job in a transaction. The claim records a worker ID, local process ID, attempt number and reserved workspace. Daybreak runs one job at a time because its checks share port 3139. The web server can restart independently.

On startup and between jobs, [recovery](../lib/run-progress.ts) checks whether an unfinished job's local process is alive. Queued work survives a restart. Checkout can be retried once before the AI stage. At or after **Editing code**, an interrupted job requires a deliberate new start. A pending cancellation takes precedence. Recovery removes the incomplete job's reserved workspace and preserves successful checkouts for publication.

The worker records stage transitions, check outcomes and cumulative usage without storing subprocess output in new logs. Provider usage can be unknown if the worker stops before the next report. Recovery assumes a single local host.

Publication remains an explicit action. SpecTiller records the PR creation attempt before sending it. A retry checks GitHub for the existing run branch and PR. If a previous attempt is recorded but the PR is missing, the outcome remains uncertain and creation is blocked pending review.

## Verification

The local Daybreak test dropped a successful start response in Chrome, reloaded the page and retried the same request. The original run ID was returned and the run count stayed unchanged. Concurrent replays returned the same ID. Changing the budget with the same key was rejected. A separate start was cancelled and its reason remained available in history.

In a local test with two workers, one claimed the job and completed all three checks after the browser closed and the web server restarted. Stopping a worker during editing left an interrupted attempt and removed its workspace. A simulated lost GitHub response resulted in one PR creation request and recovery of the existing PR.
