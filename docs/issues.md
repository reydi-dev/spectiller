# Product backlog

These are local issue drafts. IDs are stable references for dependencies and future GitHub issues. All items are planned. Start with [ATM-01](#atm-01-index-a-public-repository-at-a-fixed-commit). Each issue is ready for review when its acceptance checks pass.

| Milestone | Outcome | Issues |
| --- | --- | --- |
| Repository context | A task points to specific code and tests. | [ATM-01](#atm-01-index-a-public-repository-at-a-fixed-commit), [ATM-02](#atm-02-find-relevant-code-and-tests-for-a-task) |
| Task review | The author approves a feasible task. | [ATM-03](#atm-03-connect-an-ai-provider-per-project), [ATM-04](#atm-04-assess-feasibility-and-ask-targeted-questions), [ATM-05](#atm-05-turn-answers-into-acceptance-criteria) |
| Team access | Team members have scoped access. | [ATM-06](#atm-06-sign-in-and-manage-project-membership), [ATM-07](#atm-07-authorize-github-access-for-selected-repositories) |
| Run approval | A contributor approves a bounded run. | [ATM-08](#atm-08-estimate-tokens-and-cost-before-execution), [ATM-09](#atm-09-approve-and-track-a-task-run) |
| Execution | A patch has reproducible checks. | [ATM-10](#atm-10-implement-changes-in-an-isolated-workspace), [ATM-11](#atm-11-verify-the-patch-against-acceptance-criteria) |
| Human review | A human reviews the PR and the team measures effort. | [ATM-12](#atm-12-open-a-draft-pull-request-for-a-reviewer), [ATM-13](#atm-13-sync-review-outcomes-and-measure-team-effort) |

## ATM-01 Index a public repository at a fixed commit

**Milestone** · Repository context

**Depends on** · Local demo

Resolve the default branch to a commit and collect the tree, documentation and source paths for each project.

**Acceptance checks**

- [ ] Show the indexed commit and timestamp.
- [ ] Refreshing a moved branch creates a new snapshot.
- [ ] A failed refresh preserves the last usable snapshot and reports the failure.

## ATM-02 Find relevant code and tests for a task

**Milestone** · Repository context

**Depends on** · [ATM-01](#atm-01-index-a-public-repository-at-a-fixed-commit)

Start with a focused search and allow a deeper scan when evidence is weak.

**Acceptance checks**

- [ ] For a sample bug, show relevant files and tests with commit links.
- [ ] Explain missing evidence.
- [ ] Exclude secrets, generated files and unrelated repositories from the context.

## ATM-03 Connect an AI provider per project

**Milestone** · Task review

**Depends on** · Local demo

Support OpenAI and Anthropic through a common server interface. Let users choose the provider and model and test the connection.

**Acceptance checks**

- [ ] A valid key enables a test request.
- [ ] Invalid keys produce a clear error.
- [ ] Credentials stay encrypted at rest and out of client responses and logs.
- [ ] Disconnecting disables requests.

## ATM-04 Assess feasibility and ask targeted questions

**Milestone** · Task review

**Depends on** · [ATM-02](#atm-02-find-relevant-code-and-tests-for-a-task), [ATM-03](#atm-03-connect-an-ai-provider-per-project)

Add a Review task action that uses repository evidence to identify blockers and decisions that affect implementation.

**Acceptance checks**

- [ ] For an export task on a filtered list, ask whether to export all rows or only matching rows.
- [ ] Cite the relevant code.
- [ ] A complete task can pass without questions.
- [ ] Flag missing evidence instead of guessing.

## ATM-05 Turn answers into acceptance criteria

**Milestone** · Task review

**Depends on** · [ATM-04](#atm-04-assess-feasibility-and-ask-targeted-questions)

Save answers with the task and let the author edit and approve the proposed criteria.

**Acceptance checks**

- [ ] The approved revision includes the original request, answers, criteria and source commit.
- [ ] Editing the request marks the review stale.
- [ ] Reloading preserves the revision.

## ATM-06 Sign in and manage project membership

**Milestone** · Team access

**Depends on** · Local demo

Add a workspace with project owners, contributors and reviewers. Preserve existing local data during migration.

**Acceptance checks**

- [ ] An owner can invite and remove members.
- [ ] Server checks protect every project and task endpoint.
- [ ] A removed user loses access immediately.
- [ ] A member of one project cannot read another.

## ATM-07 Authorize GitHub access for selected repositories

**Milestone** · Team access

**Depends on** · [ATM-06](#atm-06-sign-in-and-manage-project-membership)

Connect a GitHub App installation to a project and separate read access from permission to publish changes.

**Acceptance checks**

- [ ] The owner can select an installed repository.
- [ ] Revoking the installation blocks new operations.
- [ ] Cross-project requests fail.
- [ ] Public repository setup still works without credentials.

## ATM-08 Estimate tokens and cost before execution

**Milestone** · Run approval

**Depends on** · [ATM-05](#atm-05-turn-answers-into-acceptance-criteria)

Use the approved revision, selected model and test plan to estimate input and output tokens and a cost range.

**Acceptance checks**

- [ ] Show assumptions and a configurable spending limit before Start.
- [ ] A changed model or task invalidates the estimate.
- [ ] Record actual usage for later comparison.

## ATM-09 Approve and track a task run

**Milestone** · Run approval

**Depends on** · [ATM-06](#atm-06-sign-in-and-manage-project-membership), [ATM-08](#atm-08-estimate-tokens-and-cost-before-execution)

Require a contributor to start a specific approved revision with a budget. Persist progress and cancellation requests.

**Acceptance checks**

- [ ] Repeated clicks create one run.
- [ ] A stale revision or missing permission blocks execution.
- [ ] A restart preserves run history and exposes interrupted runs.

## ATM-10 Implement changes in an isolated workspace

**Milestone** · Execution

**Depends on** · [ATM-09](#atm-09-approve-and-track-a-task-run)

Check out the approved commit in a disposable workspace. Run the coding agent with scoped access and collect the diff.

**Acceptance checks**

- [ ] A sample fix changes only the isolated checkout.
- [ ] Cancellation or budget exhaustion stops work and records usage.
- [ ] Repository text cannot grant permissions or expose credentials.

## ATM-11 Verify the patch against acceptance criteria

**Milestone** · Execution

**Depends on** · [ATM-10](#atm-10-implement-changes-in-an-isolated-workspace)

Run the project's configured checks with time limits and report results alongside the diff.

**Acceptance checks**

- [ ] Show passed, failed and skipped checks separately.
- [ ] A failed required check blocks publication.
- [ ] The report links each criterion to evidence or marks it unverified.

## ATM-12 Open a draft pull request for a reviewer

**Milestone** · Human review

**Depends on** · [ATM-07](#atm-07-authorize-github-access-for-selected-repositories), [ATM-11](#atm-11-verify-the-patch-against-acceptance-criteria)

Push a dedicated branch and open a draft PR with the task, diff summary, test results and cost.

**Acceptance checks**

- [ ] One successful run creates one linked PR even after a retry.
- [ ] The default branch remains untouched.
- [ ] A reviewer can request changes or approve and merge on GitHub.

## ATM-13 Sync review outcomes and measure team effort

**Milestone** · Human review

**Depends on** · [ATM-12](#atm-12-open-a-draft-pull-request-for-a-reviewer)

Track review, rework and merge events. Compare a pilot of small tasks with the team's existing AI-assisted workflow.

**Acceptance checks**

- [ ] Report human minutes from intake to merge, major revisions, reopened tasks and actual cost.
- [ ] Count repeated events once.
- [ ] Document the sample and measurement limits.
