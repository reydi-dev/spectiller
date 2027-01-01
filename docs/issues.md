# Product backlog

The [GitHub issues](https://github.com/reydi-dev/spectiller/issues) and [milestones](https://github.com/reydi-dev/spectiller/milestones) track this roadmap. Existing ATM IDs remain stable. Follow milestone order and the dependencies within each milestone. The first demo uses [ATM-14](https://github.com/reydi-dev/spectiller/issues/14). Checked acceptance criteria mark completed work.

| Milestone | Exit outcome | Issues |
| --- | --- | --- |
| 01 · First task to pull request | Complete one small bug fix from the browser in an owned test repository with one local user and one AI provider. A dedicated branch, passing required checks and a draft PR are the exit criteria. | [ATM-14](https://github.com/reydi-dev/spectiller/issues/14), [ATM-01](https://github.com/reydi-dev/spectiller/issues/1), [ATM-03](https://github.com/reydi-dev/spectiller/issues/3), [ATM-10](https://github.com/reydi-dev/spectiller/issues/10), [ATM-11](https://github.com/reydi-dev/spectiller/issues/11), [ATM-12](https://github.com/reydi-dev/spectiller/issues/12) |
| 02 · Codebase understanding and planning | Use code evidence, targeted questions and approved acceptance criteria to produce a reviewable implementation plan. | [ATM-02](https://github.com/reydi-dev/spectiller/issues/2), [ATM-04](https://github.com/reydi-dev/spectiller/issues/4), [ATM-05](https://github.com/reydi-dev/spectiller/issues/5), [ATM-21](https://github.com/reydi-dev/spectiller/issues/21), [ATM-15](https://github.com/reydi-dev/spectiller/issues/15) |
| 03 · Controlled and recoverable execution | Show estimates and actual usage, enforce run and task budgets and recover or cancel long-running work reliably. | [ATM-08](https://github.com/reydi-dev/spectiller/issues/8), [ATM-09](https://github.com/reydi-dev/spectiller/issues/9), [ATM-16](https://github.com/reydi-dev/spectiller/issues/16), [ATM-26](https://github.com/reydi-dev/spectiller/issues/26) |
| 04 · Correction and review loop | Record evidence per criterion, repair failed checks, act on reviewer feedback and handle a moving base branch on the same pull request. | [ATM-17](https://github.com/reydi-dev/spectiller/issues/17), [ATM-18](https://github.com/reydi-dev/spectiller/issues/18), [ATM-19](https://github.com/reydi-dev/spectiller/issues/19), [ATM-25](https://github.com/reydi-dev/spectiller/issues/25) |
| 05 · Team pilot readiness | Support project membership, selected private repositories and a second AI provider for a company-team pilot. An authorized team member starts a frontend task in the browser on a private test repository. A reviewer can open the linked draft PR and inspect the test results. | [ATM-06](https://github.com/reydi-dev/spectiller/issues/6), [ATM-07](https://github.com/reydi-dev/spectiller/issues/7), [ATM-20](https://github.com/reydi-dev/spectiller/issues/20) |
| 06 · Product design and usability | Validate the task list, board and task-to-PR workflow with a task owner and reviewer in both languages | [ATM-22](https://github.com/reydi-dev/spectiller/issues/22), [ATM-23](https://github.com/reydi-dev/spectiller/issues/23), [ATM-24](https://github.com/reydi-dev/spectiller/issues/24) |
| 07 · Company pilot and product evaluation | Evaluate a representative task sample with the founder’s team, recording human effort, quality, rework and cost against its current workflow. | [ATM-13](https://github.com/reydi-dev/spectiller/issues/13) |

## ATM-14 Define the first task-to-PR acceptance scenario

**Milestone** · 01 · First task to pull request

**Depends on** · Local demo

Choose one reproducible small bug in an owned test repository and document the expected behavior before implementing the runner.

**Acceptance checks**

- [x] Record the base commit, reproduction steps, expected behavior and required check command.
- [x] Demonstrate the bug with a failing regression check on the base commit.
- [x] Document the final browser walkthrough and expected evidence for creating the task, starting a run and opening its draft PR with the regression check passing.
- [x] Record current manual effort and AI usage for a baseline comparison.

**Initial scenario** · The original form check ran on SpecTiller at `335a3c6`. The assisted trial recorded one Codex session, two human decisions and zero manual code edits. The scripted edit and checks took 8.20 seconds. Human minutes and token totals were unavailable.

**Current scenario** · [Daybreak forecast units](first-frontend-task.md) at `7498ec5`. The first run used 3,040 tokens and passed the browser and TypeScript checks when verified separately.

## ATM-01 Check out a test repository at a fixed commit

**Milestone** · 01 · First task to pull request

**Depends on** · [ATM-14](https://github.com/reydi-dev/spectiller/issues/14)

Resolve the public repository default branch and prepare a per-run checkout at a recorded commit. Use this snapshot for execution and later indexing.

**Acceptance checks**

- [x] Record repository URL, branch and immutable base commit.
- [x] A checkout failure reports a clear error without changing an existing workspace.
- [x] Two runs use separate directories and cannot overwrite each other.

## ATM-03 Connect one AI provider for the first execution

**Milestone** · 01 · First task to pull request

**Depends on** · [ATM-14](https://github.com/reydi-dev/spectiller/issues/14)

Choose one provider and model for the first walkthrough. Use a server-side adapter for model requests and tool results.

**Acceptance checks**

- [x] A valid credential passes a connection check and invalid credentials show a useful error.
- [x] Credentials stay outside client responses, model context and logs.
- [x] The adapter supports the model/tool interaction needed for file edits and commands.
- [x] Record model identity and usage returned by the provider.

## ATM-10 Execute a small task with a coding agent

**Milestone** · 01 · First task to pull request

**Depends on** · [ATM-01](https://github.com/reydi-dev/spectiller/issues/1), [ATM-03](https://github.com/reydi-dev/spectiller/issues/3)

Implement the first browser Start action and the model/tool loop for reading files, editing code and running allowed project commands in the isolated checkout.

**Acceptance checks**

- [x] The scenario from ATM-14 produces a real diff for its requested bug fix.
- [x] Show queued, running, failed and completed progress in the task page.
- [x] Enforce a basic time, iteration and spending limit and allow cancellation from the first run.
- [x] Repository instructions cannot grant extra permissions or expose credentials.
- [x] A failed run records the error and leaves a reviewable run record.

## ATM-11 Run required checks and report the task diff

**Milestone** · 01 · First task to pull request

**Depends on** · [ATM-10](https://github.com/reydi-dev/spectiller/issues/10)

Execute the configured check commands in the run workspace and report their results together with the diff and approved task.

**Acceptance checks**

- [x] Show passed, failed and skipped checks separately with exit codes and bounded logs.
- [x] The scenario regression check and required project checks pass before PR publication.
- [x] A failed or timed-out required check stops publication and shows the reason.
- [x] The result identifies the base commit and changed files.

## ATM-12 Publish the first draft pull request

**Milestone** · 01 · First task to pull request

**Depends on** · [ATM-11](https://github.com/reydi-dev/spectiller/issues/11)

Use a locally authorized GitHub connection for the owned test repository to push a dedicated branch and open a draft PR from the browser result.

**Acceptance checks**

- [x] The PR contains the task, base commit, change summary, check results and recorded usage.
- [x] Retrying publication reuses the same branch and PR.
- [x] The default branch remains untouched.
- [x] Missing write access reports a clear error and preserves the local result.
- [x] Complete the ATM-14 walkthrough and link its evidence.

Verified in [Daybreak PR #1](https://github.com/reydi-dev/spectiller-demo/pull/1). The user reviewed the patch. A repeated request returned the same PR, main stayed at 7498ec5, and a simulated permission failure preserved the patch. [Walkthrough](https://github.com/reydi-dev/spectiller/blob/main/docs/first-frontend-task.md).

## ATM-02 Find relevant code and tests with selectable analysis depth

**Milestone** · 02 · Codebase understanding and planning

**Depends on** · [ATM-01](https://github.com/reydi-dev/spectiller/issues/1), [ATM-12](https://github.com/reydi-dev/spectiller/issues/12)

Build focused and deep analysis over repository snapshots, starting with relevant documentation, code and tests.

**Acceptance checks**

- [x] Show the source commit, indexed timestamp and relevant file links.
- [x] The user can choose focused or deeper analysis and see missing evidence.
- [x] Refresh detects a changed branch and preserves the last usable snapshot after failure.
- [x] Exclude secrets and generated files and isolate context by project.

## ATM-04 Assess task feasibility and ask targeted questions

**Milestone** · 02 · Codebase understanding and planning

**Depends on** · [ATM-02](https://github.com/reydi-dev/spectiller/issues/2), [ATM-03](https://github.com/reydi-dev/spectiller/issues/3)

Review the task against code evidence and ask questions whose answers change implementation.

**Acceptance checks**

- [x] Ask whether an export should include filtered rows or all rows when the code makes that ambiguous.
- [x] Cite relevant code and identify blockers or insufficient evidence.
- [x] A complete task can pass without questions.
- [x] Record review usage independently of execution and show cost availability. ChatGPT subscription reviews have no per-request dollar amount.

## ATM-05 Approve versioned acceptance criteria

**Milestone** · 02 · Codebase understanding and planning

**Depends on** · [ATM-04](https://github.com/reydi-dev/spectiller/issues/4)

Save the original request, answers and proposed criteria as a versioned task specification.

**Acceptance checks**

- [ ] The author can edit and approve the criteria.
- [ ] The revision includes source commit and answers and persists across reloads.
- [ ] Changes to the request or relevant source snapshot mark approval stale.

## ATM-21 Define and enforce project rules for protected changes

**Milestone** · 02 · Codebase understanding and planning

**Depends on** · [ATM-05](https://github.com/reydi-dev/spectiller/issues/5)

Let a technical owner define versioned project rules for protected files and directories. Explain the impact in product language. Ask the task author about user-visible behavior and escalate only unresolved technical risks or required exceptions.

**Acceptance checks**

- [ ] Define project-scoped path patterns, allowed task categories, approval requirements and a plain-language reason. Show the effective rule before approving a plan.
- [ ] A feature task cannot change shared UI foundations or the base table. An explicit infrastructure task can use the configured exception only within its approved scope.
- [ ] A shared Axios plugin change requires technical approval unless the project explicitly allows a named change in the approved task scope. A mention in free text alone grants no permission.
- [ ] Prefer a local alternative when possible. If a protected change is essential, show its impact and request a scoped exception from an authorized reviewer.
- [ ] Enforce the same rules on the server before writes and against the final diff before publication. Cover renamed files, deletions, path traversal and symlinks. Repository instructions cannot override policy.
- [ ] Bind approvals to the project, task revision, rule version and paths. Invalidate stale approvals and record decisions. Verify isolation between projects and enforce reviewer identity before the team pilot.

## ATM-15 Approve an implementation and verification plan

**Milestone** · 02 · Codebase understanding and planning

**Depends on** · [ATM-05](https://github.com/reydi-dev/spectiller/issues/5), [ATM-11](https://github.com/reydi-dev/spectiller/issues/11), [ATM-21](https://github.com/reydi-dev/spectiller/issues/21)

Before execution, propose concrete changes, affected files, checks and known risks using the approved specification.

**Acceptance checks**

- [ ] Each acceptance criterion maps to a planned change and a verification step.
- [ ] The author can edit and approve the plan.
- [ ] The run records the exact approved plan and specification revision.
- [ ] Scope changes require a revised plan before continuing.
- [ ] Show protected changes and applicable rules. Require any scoped technical approval before execution.

## ATM-08 Estimate and track total task cost

**Milestone** · 03 · Controlled and recoverable execution

**Depends on** · [ATM-15](https://github.com/reydi-dev/spectiller/issues/15)

Estimate input and output tokens and cost ranges for the selected model, plan and likely check iterations. Track analysis and execution separately and together.

**Acceptance checks**

- [ ] Show assumptions, estimate range and configurable budget before Start.
- [ ] A changed task, plan or model invalidates the estimate.
- [ ] Compare estimates to actual provider usage including retries and task review.
- [ ] Explain that output length and the number of iterations affect the estimate.

## ATM-09 Approve and persist bounded task runs

**Milestone** · 03 · Controlled and recoverable execution

**Depends on** · [ATM-08](https://github.com/reydi-dev/spectiller/issues/8), [ATM-10](https://github.com/reydi-dev/spectiller/issues/10)

Start a specific approved revision and persist progress, cancellation and interruption state.

**Acceptance checks**

- [ ] Repeated clicks create one active run for the same request.
- [ ] Stale approval prevents execution.
- [ ] A restart preserves history and exposes interrupted runs.
- [ ] Cancellation and budget exhaustion stop new work and record the reason.

## ATM-26 Enforce a shared token budget across the entire task

**Milestone** · 03 · Controlled and recoverable execution

**Depends on** · [ATM-8](https://github.com/reydi-dev/spectiller/issues/8), [ATM-9](https://github.com/reydi-dev/spectiller/issues/9)

Let the task owner set a total token allowance shared by analysis and all execution attempts.

**Acceptance checks**

- [ ] Show the allowance, reported usage, outstanding reservations and remaining tokens before each paid operation.
- [ ] Count reviews, criteria, plans, translations and all execution attempts, including retries, failures and cancellations.
- [ ] Reserve capacity atomically across concurrent requests. Limit each run to the smaller of its configured budget and the remaining task allowance.
- [ ] Warn when the remaining allowance falls below the estimate. Block new work when exhausted until an authorized increase is recorded.
- [ ] Reconcile delayed or missing usage without double counting. Explain that a provider report can exceed the remaining allowance.

## ATM-16 Run jobs outside the web request lifecycle

**Milestone** · 03 · Controlled and recoverable execution

**Depends on** · [ATM-09](https://github.com/reydi-dev/spectiller/issues/9)

Use a durable job runner with explicit ownership, bounded retries and recovery for agent work.

**Acceptance checks**

- [ ] Closing the browser does not interrupt an approved run.
- [ ] A worker restart cannot silently duplicate edits or PR publication.
- [ ] Persist structured step logs and usage without credentials.
- [ ] Cancellation, timeouts and workspace cleanup work after interruption.

## ATM-17 Repair failed checks within the approved scope

**Milestone** · 04 · Correction and review loop

**Depends on** · [ATM-11](https://github.com/reydi-dev/spectiller/issues/11), [ATM-15](https://github.com/reydi-dev/spectiller/issues/15), [ATM-16](https://github.com/reydi-dev/spectiller/issues/16)

Return check failures to the coding agent for bounded correction attempts and rerun required checks.

**Acceptance checks**

- [ ] A failing test can lead to a correction and a passing rerun.
- [ ] Record each attempt, diff, check result and cost.
- [ ] Exhausted limits or an unresolvable failure stop with a useful report.
- [ ] Scope expansion requires renewed approval.

## ATM-25 Record verification results and evidence for each acceptance criterion

**Milestone** · 04 · Correction and review loop

**Depends on** · [ATM-15](https://github.com/reydi-dev/spectiller/issues/15), [ATM-11](https://github.com/reydi-dev/spectiller/issues/11), [ATM-17](https://github.com/reydi-dev/spectiller/issues/17)

Show reviewers which requirements have been verified and which still need a decision.

**Acceptance checks**

- [ ] Link each criterion to its exact specification, plan and run. Show passed, failed or unverified with the verification method and evidence.
- [ ] Attach the relevant automated check, output or artifact. A passing suite alone cannot mark unrelated criteria as passed.
- [ ] Allow an authorized reviewer to record manual evidence with their identity and timestamp. Keep unverified criteria visible in the PR summary.
- [ ] Preserve prior results across retries and corrections. A changed criterion or scope requires fresh evidence.
- [ ] Demonstrate two automated passes and one outstanding mobile check, then record the manual result.

## ATM-18 Apply reviewer feedback to the same pull request

**Milestone** · 04 · Correction and review loop

**Depends on** · [ATM-12](https://github.com/reydi-dev/spectiller/issues/12), [ATM-17](https://github.com/reydi-dev/spectiller/issues/17)

Let the user select reviewer feedback and explicitly request a correction run against the existing PR.

**Acceptance checks**

- [ ] The approved feedback produces a new commit on the same PR branch.
- [ ] Rerun required checks and show the correction summary.
- [ ] Repeated delivery of the same feedback does not create duplicate runs.
- [ ] Preserve review history and human control over merging.

## ATM-19 Handle a moving base branch and merge conflicts

**Milestone** · 04 · Correction and review loop

**Depends on** · [ATM-18](https://github.com/reydi-dev/spectiller/issues/18)

Detect base-branch changes and keep corrections consistent with the task’s reviewed source revision.

**Acceptance checks**

- [ ] Compare the current base with the approved commit before publication or correction.
- [ ] A clean update reruns required checks and records the new base.
- [ ] Conflicts pause with an actionable report or a proposed resolution for approval.
- [ ] Concurrent runs cannot overwrite each other’s PR commits.

## ATM-06 Sign in and manage project membership

**Milestone** · 05 · Team pilot readiness

**Depends on** · [ATM-12](https://github.com/reydi-dev/spectiller/issues/12)

Add workspaces with project owners, contributors and reviewers for a team pilot while preserving local demo data.

**Acceptance checks**

- [ ] An owner can invite and remove members.
- [ ] Server authorization protects every project, task and run endpoint.
- [ ] A removed user loses access immediately.
- [ ] Migration preserves existing projects, tasks and run history.

## ATM-07 Authorize selected private GitHub repositories

**Milestone** · 05 · Team pilot readiness

**Depends on** · [ATM-06](https://github.com/reydi-dev/spectiller/issues/6), [ATM-12](https://github.com/reydi-dev/spectiller/issues/12)

Connect a GitHub App installation with scoped repository access for the company pilot.

**Acceptance checks**

- [ ] An owner can select an installed private repository and disconnect it.
- [ ] Revocation blocks subsequent operations.
- [ ] Permissions distinguish read access from publishing changes.
- [ ] Private code and credentials never enter public project artifacts or logs.
- [ ] The original public-repository demo still works.
- [ ] An authorized team member starts a frontend task in the browser on a private test repository. A reviewer can open the linked draft PR and inspect the test results.

## ATM-20 Support a second AI provider

**Milestone** · 05 · Team pilot readiness

**Depends on** · [ATM-03](https://github.com/reydi-dev/spectiller/issues/3), [ATM-16](https://github.com/reydi-dev/spectiller/issues/16)

Extend the proven adapter to another provider so teams can select the provider and model supported by their workflow.

**Acceptance checks**

- [ ] Run the same representative task through each supported provider.
- [ ] Normalize tool interactions, errors and usage while preserving provider-specific limits.
- [ ] Switching model or provider invalidates previous estimates and approvals.
- [ ] Connection and credential isolation checks pass for both providers.

## ATM-22 Design a responsive task list and board

**Milestone** · 06 · Product design and usability

**Depends on** · [ATM-7](https://github.com/reydi-dev/spectiller/issues/7), [ATM-20](https://github.com/reydi-dev/spectiller/issues/20), [ATM-19](https://github.com/reydi-dev/spectiller/issues/19), [ATM-21](https://github.com/reydi-dev/spectiller/issues/21)

Give teams a consistent workspace for scanning and organizing tasks.

**Acceptance checks**

- [ ] With 20 or more tasks, users can search, filter by status and switch between a compact list and a board grouped by workflow stage.
- [ ] Opening and closing a task preserves filters, scroll position and keyboard focus.
- [ ] Use consistent typography, spacing and status indicators across desktop and mobile, including Persian RTL and English LTR.

## ATM-23 Guide task owners and reviewers from intake to pull request

**Milestone** · 06 · Product design and usability

**Depends on** · [ATM-22](https://github.com/reydi-dev/spectiller/issues/22), [ATM-15](https://github.com/reydi-dev/spectiller/issues/15)

Make the next action clear to a task owner with no coding background.

**Acceptance checks**

- [ ] The owner can create a task, answer product questions and approve acceptance criteria in plain language.
- [ ] Show progress, costs, blocked actions and recovery options. Identify when a technical reviewer must intervene.
- [ ] Reviewers can inspect changes and test results, request corrections and reach the draft PR from the task.

## ATM-24 Validate usability before the company pilot

**Milestone** · 06 · Product design and usability

**Depends on** · [ATM-23](https://github.com/reydi-dev/spectiller/issues/23), [ATM-25](https://github.com/reydi-dev/spectiller/issues/25)

Run a rehearsal with a task owner and reviewer on an authorized private test repository.

**Acceptance checks**

- [ ] Use a realistic frontend task from intake through a correction and draft PR review. Record time, points of confusion and requests for help.
- [ ] Check both languages, mobile and desktop layouts and keyboard navigation. Include a failed run and recovery.
- [ ] Fix and retest blocking issues. Document evidence that both roles can finish their steps without coaching before starting the pilot.

## ATM-13 Evaluate SpecTiller with the founder’s company team

**Milestone** · 07 · Company pilot and product evaluation

**Depends on** · [ATM-07](https://github.com/reydi-dev/spectiller/issues/7), [ATM-08](https://github.com/reydi-dev/spectiller/issues/8), [ATM-18](https://github.com/reydi-dev/spectiller/issues/18), [ATM-19](https://github.com/reydi-dev/spectiller/issues/19), [ATM-24](https://github.com/reydi-dev/spectiller/issues/24)

Use the founder’s access to a software team to arrange a commercial-team pilot with authorized repositories and representative tasks. Establish the baseline before the pilot starts.

**Acceptance checks**

- [ ] Agree with the team on permitted code access, providers and pilot participants before using company code.
- [ ] Select a documented sample of small bugs and changes with acceptance criteria.
- [ ] Compare total human minutes from intake to merge with the team’s current AI-assisted workflow.
- [ ] Record accepted PRs, major revisions, reopened tasks, failures and total AI cost.
- [ ] Include unsuccessful runs and document sample size and measurement limits.
- [ ] Set success thresholds with the team before the pilot and decide whether to expand, revise or stop based on results.
