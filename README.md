# SpecTiller

**From spec to pull request.**

SpecTiller is building AI-powered software development automation. The product vision is to understand a codebase, refine requirements, plan implementation, write code, run tests and deliver pull requests ready for human review.

The current release is a local demo with project membership, public GitHub repository verification, task tracking and a first frontend fix with Codex.

## Run locally

Use Node.js 24 with npm and Git on your PATH. GitHub verification needs internet access and uses the public API without a token. Anonymous requests are subject to rate limits.

From the repository root, run:

```sh
npm ci
npm run setup-owner
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Stop the server with Ctrl+C and restart it with `npm run dev`.

To execute tasks, open a second terminal in the same repository and run `npm run worker`. This compiles the worker with TypeScript and starts a separate Node.js process. Both processes share `data/tasks.sqlite`. A task can be queued while the worker is offline. Restart the worker after changing its code.

The app creates `data/tasks.sqlite` on first use. Keep the data directory to retain projects and tasks. Git ignores the database and local environment files. The app binds to loopback and uses the local operator's Codex and GitHub credentials. Use only with trusted participants.

## First sign-in and project access

Run `npm run setup-owner` once before the first sign-in. Enter the printed code, a username and a password of at least 12 characters. The code expires after 15 minutes. Rerunning setup before registration replaces the code. The first owner receives all existing projects with their tasks and run history. On subsequent starts, run only `npm run dev` and sign in without a code.

Each project has its own membership. A signed-in user owns the projects they create.

- **Owner** manages members and can perform all project actions.
- **Contributor** can create tasks, prepare workspaces, approve criteria, run changes and publish draft PRs.
- **Reviewer** can read tasks, saved reviews, criteria, test results and changes, follow the PR link and decide protected change requests.

In **Project members**, choose a role and select **Create invitation**. Share the single-use code privately. It expires in 24 hours. The recipient enters the code at sign-in with existing credentials or a new username and password. Reload the project to see the new member. Select **Remove** to revoke access on the next request, including requests from existing sessions. Removal leaves other project memberships and already-started runs intact.

Sessions expire after 12 hours. Sign out to end the current session early. Use separate browser profiles to test membership locally.

## Language

Use the header switch to choose English or Persian. The browser remembers the choice and the page follows the selected writing direction. New reviews and acceptance criteria use the selected language. For existing text, expand **ترجمهٔ فارسی** and select **ترجمه به فارسی** to request a separate translation through Codex. This uses subscription capacity. Saved task text and approved criteria retain their original wording.

## Try the current release

1. Enter a project name and a public repository URL such as `https://github.com/vercel/next.js`. The server verifies the repository and stores its canonical URL and default branch.
2. Open the project and create a task with a title and description.
3. Repeat with `https://github.com/react/react` and a different task. Open each project to check that only its own task appears.
4. Restart the server and reopen both projects. The tasks and branches should still be there.
5. Try an invalid URL. The form should explain the error and leave the project list unchanged.
6. Open a project and select **Prepare workspace**. Leave the SHA blank for the current default branch tip or enter a full commit SHA for a specific revision. Each successful request creates a separate checkout in `data/workspaces/<id>` and records its repository, branch and base commit in SQLite. The page links to the commit.

## Find relevant files

Open a task and expand **Find relevant files**. Select **Refresh and analyze** to index the default branch at a specific commit. Daybreak uses its pinned demo commit for indexing, review and execution. Use **Analyze indexed files** to reuse the last successful index. A failed refresh preserves that index.

Focused analysis ranks up to four files by matching task terms in paths and content. Deep analysis also follows nearby relative imports. The report links to the indexed revision and lists missing evidence. The index stores search terms and relationships locally. It skips common generated paths, sensitive filenames and recognizable credential patterns. These filters are heuristic.

## Review a task

Index the repository, then select **Review task**. Codex reviews the task text and up to 160 lines from each of six relevant files at the indexed commit. It can ask questions, flag blockers or report missing evidence. The server validates file and line references before displaying links. A review does not start a coding run.

The local database records the model, token counts, revision and review. ChatGPT subscription usage does not provide a dollar amount per review, so the cost field remains unknown.

## Approve acceptance criteria

After a task review, answer each question and select **Generate criteria**. For a clear task, generate criteria directly. Edit one criterion per line and select **Approve criteria**. Each draft and approval preserves the original request, questions, answers and indexed commit in SQLite.

Changing the request, reviewing it again or indexing a different commit marks the previous version stale. Review the current task and generate new criteria before approving. The Daybreak demo still runs against its pinned commit.

## Protect shared files

In **Project rules**, the owner can save a repository-relative file such as `src/plugins/axios.ts` or a directory pattern such as `src/ui/**`. Use the same pattern to replace a rule. Explain the effect on users, choose **Infrastructure only** or **Any category**, and select an approval mode. Overlapping rules all apply. Saving or removing a rule creates a new project policy version.

After approving the task criteria, open **Project rules and task scope** in the task card. Prefer a local change. If a shared file must change, select the task category, name the exact file and explain the impact and why a local change is insufficient. A mention in the task description grants no access.

- **Technical review required** sends the request to a different project owner or reviewer. They can approve or reject it in the same card. Refresh the rules to see the decision.
- **Explicit scope only** lets the owner preauthorize a named change within the approved task revision. The author still has to record the exact path and impact.

The server checks the current task, source revision, policy version, path and reviewer membership. A new review, changed task or policy, or loss of reviewer access makes the old grant stale. The database retains requests and decisions. The runner checks access at start, before editing and after verification. Publication checks it again and compares the workspace with the verified patch.

Rules can be configured for any project. The current runner only edits `app/weather.tsx` on the pinned Daybreak commit. A protected edit requires approved criteria for that exact commit. The runner rejects deletions, renames, symlinks and changes to other tracked files.

## Approve an implementation plan

After approving the criteria, open **Implementation plan** and select **Generate plan**. Codex uses the approved specification, indexed code excerpts and project rules to propose one step per criterion. Review the affected file, change, verification and risk. The file picker is limited to relevant indexed source files. Daybreak supports only `app/weather.tsx`.

For a protected file, obtain access under **Project rules and task scope**, then select **Refresh plan** before editing. Refresh reloads saved content. Select **Approve plan** to save an immutable version. A new review, specification, source revision or policy requires a new plan. Editing an approved plan requires fresh approval.

The server checks the selected plan and current permissions at start, before editing, after verification and before publishing. Each new run records both version IDs. The proposed verification describes how to check the criterion. The runner executes the fixed Daybreak checks, never arbitrary commands from the plan.

## Task usage and estimates

Open the approved implementation plan to see the estimate before starting Daybreak. The range uses the serialized specification and plan, indexed file size, a fixed prompt allowance and one or two edit/check exchanges. Larger responses and more iterations increase usage. This heuristic uses 4 KiB for older indexes without file sizes. Refresh the index for a measured size. The server rejects stale estimates when the task, plan, model or rates change.

Set a whole-token budget from 1 to 12,000 per execution. The default is 12,000. The runner stops when a provider update reaches or exceeds the budget. A single update can exceed the limit. The limit applies to the run, including its AI calls, and excludes earlier analysis.

**Reported usage** adds review, criteria generation, planning and translation to all execution attempts, including failed and cancelled runs with reported usage. Each run retains its estimate, budget and actual token counts. Older runs may have only a total. Earlier untracked calls cannot be recovered. The project connection test is separate.

The ChatGPT sign-in flow returns token usage without a per-request dollar charge. To see optional dollar estimates, set `SPECTILLER_RATE_MODEL` to the exact model and supply `SPECTILLER_INPUT_USD_PER_MILLION` and `SPECTILLER_OUTPUT_USD_PER_MILLION` in the local server environment. Restart the server after changing rates. These figures are rate-based estimates. Each run uses its saved rates for comparison. Task totals use current rates when all entries have matching models and complete input/output counts.

## Run the first task

Use the [frontend scenario](docs/first-frontend-task.md) in a project linked to `https://github.com/reydi-dev/spectiller-demo`. Create the task, index the repository, review the task and approve the criteria and plan before selecting **Start**. Each run creates a fresh checkout at the pinned demo commit. Codex receives the approved specification and plan and can read and edit only app/weather.tsx and inspect the Git diff.

Use **Cancel** to stop a run. The worker allows one active run per task, a four-minute deadline, a 60-second Codex timeout and five tool calls. Closing the browser or restarting the web server leaves the worker running. See **Run history** for stage transitions and token usage.

See [Preventing duplicate task runs](docs/run-safety.md) for request replay, progress, cancellation and restart recovery. Use **Retry start request** after a lost response. An interrupted run requires a deliberate new start.

Open **View changes** to inspect the patch. SpecTiller runs `git diff --check`, installs the locked dependencies with lifecycle scripts disabled, runs TypeScript and starts a temporary Daybreak server on port 3139 for the Chrome forecast check. Keep that port free and install Google Chrome. Each required check has a 45-second limit. New reports retain exit codes and fixed result messages. Completion requires all checks to pass and the verified diff to match the original patch.

### Publish a draft pull request

Use the local Git credential helper signed in as `reydi-dev` with write access to `reydi-dev/spectiller-demo`. The server uses the saved GitHub credential for GitHub REST API requests. A verified run offers **Create draft PR**. The server checks the recorded results, base revision and patch, then creates a dedicated branch and a draft PR. Retrying the same run reuses its branch and PR. The link is stored in SQLite.

### Local AI connection

Install the Codex CLI with `codex` on your PATH and sign in with ChatGPT using `codex login`. Check the login with `codex login status` before starting Next.js. The local demo uses Codex App Server with isolated dynamic tools and `gpt-6.2-sol`. This requires a compatible CLI and model access under your ChatGPT plan.

Open a project and select **Test AI connection**. Codex calls a test tool and returns its temporary value. The server records the reported model and token counts in SQLite. The test uses subscription capacity and sends no project files. A separate OpenAI API key is unnecessary for this local workflow.

## Development

Next.js serves the React UI and TypeScript API from the same application. Server pages read SQLite directly. The forms submit JSON to route handlers.

| Location | Responsibility |
| --- | --- |
| `app/` | Project list, project details and creation forms |
| `app/api/projects/` | List and create projects and their tasks |
| `lib/github.ts` | Validate URLs and look up public repository metadata |
| `lib/db.ts` | Initialize SQLite and link tasks to projects by ID |

Run `npm run typecheck` for TypeScript checks and `npm run build` for a production build. With the development server stopped, use `npm start` to serve the build locally.

## Roadmap

The first milestone is complete. SpecTiller fixed the forecast unit conversion in Daybreak, ran the required checks and created [draft PR #1](https://github.com/reydi-dev/spectiller-demo/pull/1). The [frontend scenario](docs/first-frontend-task.md) records the walkthrough.

| Milestone | Deliverable |
| --- | --- |
| 01 · First task to pull request | Fixed-commit checkout, one provider, bounded coding-agent execution, required checks and a draft PR |
| 02 · Codebase understanding and planning | Focused or deep analysis, targeted questions, versioned acceptance criteria, project rules for protected changes and an approved implementation plan |
| 03 · Controlled and recoverable execution | Estimates, actual usage, per-run budgets, [shared task budget](https://github.com/reydi-dev/spectiller/issues/26), persistent jobs, cancellation and restart recovery |
| 04 · Correction and review loop | [Verification results and evidence per acceptance criterion](https://github.com/reydi-dev/spectiller/issues/25), bounded test repair, reviewer-requested corrections on the same PR and handling of base-branch changes |
| 05 · Team pilot readiness | Sign-in, project membership, selected private repositories and a second provider. An authorized team member starts a frontend task in the browser on a private test repository. A reviewer can open the linked draft PR and inspect the test results. |
| 06 · Product design and usability | Validate the task list, board and task-to-PR workflow with a task owner and reviewer in both languages |
| 07 · Company pilot and product evaluation | A measured trial with the founder's software team using representative tasks |

The [backlog](docs/issues.md) records acceptance checks and dependencies. Basic execution limits and cancellation are part of the first milestone. Later milestones extend reliability, scope and team access.

## Company pilot

The founder participates in a software team that can provide a potential commercial pilot setting. Before using company code, agree with the team on permitted repositories, AI providers and participants.

Record the current workflow's human effort and AI usage before the pilot. Compare total human time from intake to merge, PR acceptance, major revisions, reopened tasks, failures and total AI cost. Include unsuccessful runs. Agree on sample selection and success thresholds before measuring results, then use the findings to decide how to expand the product.
