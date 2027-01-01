# Preventing duplicate task runs

## What we can demonstrate today

SpecTiller allows **one active run per task**. If two people start the same task while it is queued or running, only one request starts the AI workflow. The other receives HTTP 409. This protects the team from paying for overlapping runs of the same task.

## How it works

1. The [start endpoint](../app/api/projects/[id]/tasks/[taskId]/runs/route.ts) checks project access and locates the task.
2. The [runner](../lib/runs.ts) attempts to insert a queued run. A [unique SQLite index](../lib/db.ts) enforces one row per task across both active states. This makes the decision atomic even when requests arrive together.
3. Only a successful insert starts the workflow. The endpoint returns HTTP 202 and the run ID. A conflicting request returns HTTP 409.

## Verification

An in-memory SQLite check using the application schema and insert statement produced these results without calling AI.

| Existing state | Rows inserted by a start request |
| --- | ---: |
| No previous run | 1 |
| Queued | 0 |
| Running | 0 |
| Completed | 1 |

For a live demo, use the [Daybreak scenario](first-frontend-task.md). Open the same task in two tabs and start it in both while the first run is active. Check that the second request returns 409 and both tabs show the same run ID after reopening the task.

## Planned retry protection

Once a run finishes, another start can incur a new AI charge. If the original response was lost, the browser currently has no way to distinguish a retry from an intentional rerun.

For [ATM-09](https://github.com/reydi-dev/spectiller/issues/9), the proposed design is to generate a request key on each deliberate start and reuse it on network retries. The server would store the key with the run and return the original run ID and status for a repeat request, even after completion. A deliberate rerun would use a fresh key.

[ATM-16](https://github.com/reydi-dev/spectiller/issues/16) covers worker recovery. A worker that loses contact with the AI provider after submission must reconcile the previous attempt before resubmitting. A browser request key alone cannot guarantee a single provider charge.
