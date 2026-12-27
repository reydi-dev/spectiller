# SpecTiller

**From spec to pull request.**

SpecTiller is building AI-powered software development automation. The product vision is to understand a codebase, refine requirements, plan implementation, write code, run tests and deliver pull requests ready for human review.

The current release is a single-user local demo for creating projects, verifying public GitHub repositories and tracking project-specific tasks in SQLite. The roadmap covers the full journey from task intake to human-reviewed delivery.

## Run locally

Use Node.js 24 with npm. GitHub verification needs internet access and uses the public API without a token. Anonymous requests are subject to rate limits.

From the repository root, run:

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Stop the server with Ctrl+C and restart it with `npm run dev`.

The app creates `data/tasks.sqlite` on first use. Keep the data directory to retain projects and tasks. Git ignores the database and local environment files. The app binds to loopback and assumes a single trusted user.

## Try the current release

1. Enter a project name and a public repository URL such as `https://github.com/vercel/next.js`. The server verifies the repository and stores its canonical URL and default branch.
2. Open the project and create a task with a title and description.
3. Repeat with `https://github.com/react/react` and a different task. Open each project to check that only its own task appears.
4. Restart the server and reopen both projects. The tasks and branches should still be there.
5. Try an invalid URL. The form should explain the error and leave the project list unchanged.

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

The [issue backlog](docs/issues.md) defines dependencies and acceptance checks for each milestone. The next step is to index a repository at a specific commit and find the code and tests relevant to a task.

1. **Review the task.** Use focused or deep repository analysis to check feasibility. Ask questions that change implementation decisions and turn the answers into acceptance criteria.
2. **Support teams.** Add sign-in, project membership, scoped GitHub access and a choice of AI provider.
3. **Approve a run.** Estimate token usage and cost. Let the user set a budget and explicitly start an approved task.
4. **Implement and verify.** Make changes in an isolated checkout, run checks and report results against the criteria.
5. **Hand off for review.** Open a draft pull request with the evidence. A human decides whether to request changes or merge.

These capabilities are planned. The demo only reads public repository metadata. It has no authentication, AI execution or GitHub write access.

The pilot will compare human time from task intake to merge against the team's existing AI-assisted workflow. It will also track major revisions, reopened tasks and actual cost.
