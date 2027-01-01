import { mkdirSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      repository TEXT NOT NULL,
      branch TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id);
    CREATE TABLE IF NOT EXISTS checkouts (
      id TEXT PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      repository TEXT NOT NULL,
      branch TEXT NOT NULL,
      base_commit TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_checks (
      id INTEGER PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL,
      output_tokens INTEGER NOT NULL,
      total_tokens INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      checkout_id TEXT REFERENCES checkouts(id),
      status TEXT NOT NULL CHECK(status IN ('queued','running','completed','failed','cancelled')),
      model TEXT,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      diff TEXT,
      error TEXT
    );
    -- Enforce one active run per task even when two requests arrive together.
    CREATE UNIQUE INDEX IF NOT EXISTS active_task_run ON runs(task_id)
      WHERE status IN ('queued', 'running');
    CREATE TABLE IF NOT EXISTS run_progress (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      request_key TEXT NOT NULL,
      worker_pid INTEGER NOT NULL,
      stage TEXT NOT NULL,
      cancellation_requested INTEGER NOT NULL DEFAULT 0,
      interrupted INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (task_id, request_key)
    );
    -- Keep older databases' status constraint intact while exposing interruptions separately.
    CREATE VIEW IF NOT EXISTS run_state AS
      SELECT r.rowid AS sequence, r.id, r.task_id,
        CASE WHEN p.interrupted = 1 THEN 'interrupted' ELSE r.status END AS status,
        p.stage, p.cancellation_requested, p.updated_at
      FROM runs r LEFT JOIN run_progress p ON p.run_id = r.id;
    CREATE TABLE IF NOT EXISTS run_jobs (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      owner TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      workspace_id TEXT,
      cleanup_pending INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS run_events (
      id INTEGER PRIMARY KEY,
      run_id TEXT NOT NULL REFERENCES runs(id),
      stage TEXT NOT NULL,
      event TEXT NOT NULL,
      total_tokens INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS run_events_run ON run_events(run_id, id);
    CREATE TABLE IF NOT EXISTS publication_attempts (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS run_checks (
      run_id TEXT NOT NULL REFERENCES runs(id),
      name TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('passed','failed','skipped')),
      exit_code INTEGER,
      log TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (run_id, name)
    );
    CREATE TABLE IF NOT EXISTS publications (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      url TEXT NOT NULL,
      branch TEXT NOT NULL UNIQUE,
      commit_sha TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS repository_indexes (
      project_id INTEGER PRIMARY KEY REFERENCES projects(id),
      repository TEXT NOT NULL,
      branch TEXT NOT NULL,
      revision TEXT NOT NULL,
      indexed_at TEXT NOT NULL,
      files TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS task_reviews (
      id INTEGER PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      revision TEXT NOT NULL,
      model TEXT,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL,
      report TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS task_specs (
      id INTEGER PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      review_id INTEGER NOT NULL REFERENCES task_reviews(id),
      revision TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      answers TEXT NOT NULL,
      criteria TEXT NOT NULL,
      approved INTEGER NOT NULL CHECK(approved IN (0, 1))
    );
    CREATE INDEX IF NOT EXISTS specs_task ON task_specs(task_id, id);
    CREATE TABLE IF NOT EXISTS task_plans (
      id INTEGER PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      spec_id INTEGER NOT NULL REFERENCES task_specs(id),
      policy_version INTEGER NOT NULL,
      author_id INTEGER NOT NULL REFERENCES users(id),
      steps TEXT NOT NULL,
      approved INTEGER NOT NULL CHECK(approved IN (0,1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS plans_task ON task_plans(task_id, id);
    CREATE TABLE IF NOT EXISTS run_plans (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      plan_id INTEGER NOT NULL REFERENCES task_plans(id),
      spec_id INTEGER NOT NULL REFERENCES task_specs(id)
    );
    CREATE TABLE IF NOT EXISTS run_estimates (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      estimate TEXT NOT NULL,
      input_tokens INTEGER,
      output_tokens INTEGER
    );
    CREATE TABLE IF NOT EXISTS analysis_usage (
      id INTEGER PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      stage TEXT NOT NULL CHECK(stage IN ('criteria','plan','translation')),
      model TEXT,
      input_tokens INTEGER,
      output_tokens INTEGER,
      total_tokens INTEGER
    );
    CREATE INDEX IF NOT EXISTS usage_task ON analysis_usage(task_id, id);
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS memberships (
      project_id INTEGER NOT NULL REFERENCES projects(id),
      user_id INTEGER NOT NULL REFERENCES users(id),
      role TEXT NOT NULL CHECK(role IN ('owner','contributor','reviewer')),
      PRIMARY KEY (project_id, user_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS project_owner ON memberships(project_id) WHERE role = 'owner';
    CREATE TABLE IF NOT EXISTS project_policies (
      id INTEGER PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      author_id INTEGER NOT NULL REFERENCES users(id),
      rules TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS policies_project ON project_policies(project_id, id);
    CREATE TABLE IF NOT EXISTS protected_changes (
      id INTEGER PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id),
      task_id INTEGER NOT NULL REFERENCES tasks(id),
      spec_id INTEGER NOT NULL REFERENCES task_specs(id),
      policy_id INTEGER NOT NULL REFERENCES project_policies(id),
      path TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('feature','infrastructure')),
      impact TEXT NOT NULL,
      author_id INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS changes_task ON protected_changes(task_id, path, id);
    CREATE TABLE IF NOT EXISTS change_decisions (
      change_id INTEGER PRIMARY KEY REFERENCES protected_changes(id),
      reviewer_id INTEGER NOT NULL REFERENCES users(id),
      approved INTEGER NOT NULL CHECK(approved IN (0,1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS run_permissions (
      run_id TEXT PRIMARY KEY REFERENCES runs(id),
      policy_id INTEGER NOT NULL,
      change_id INTEGER REFERENCES protected_changes(id)
    );
    CREATE TABLE IF NOT EXISTS invitations (
      token_hash TEXT PRIMARY KEY,
      project_id INTEGER REFERENCES projects(id),
      role TEXT NOT NULL CHECK(role IN ('owner','contributor','reviewer')),
      expires INTEGER NOT NULL
    );
  `)
}

// Reuse the SQLite connection across Next.js development reloads.
const local = globalThis as typeof globalThis & { taskDatabase?: DatabaseSync }
mkdirSync("data", { recursive: true })
export const db = local.taskDatabase ??= new DatabaseSync("data/tasks.sqlite")
db.exec("PRAGMA busy_timeout = 5000")
// New tables must also be initialized when development reloads reuse the connection.
initializeSchema(db)

// Keep first-owner migration and invitation redemption atomic across connections.
export function transaction<T>(work: () => T): T {
  db.exec("BEGIN IMMEDIATE")
  try {
    const result = work()
    db.exec("COMMIT")
    return result
  } catch (error) {
    db.exec("ROLLBACK")
    throw error
  }
}

export type Project = { id: number; name: string; repository: string; branch: string }
export type Task = { id: number; title: string; description: string }
export type Checkout = { id: string; repository: string; branch: string; base_commit: string }
export type AiCheck = { model: string; input_tokens: number; output_tokens: number; total_tokens: number }
export type Run = {
  id: string
  plan_id: number | null
  spec_id: number | null
  status: "queued" | "running" | "completed" | "failed" | "cancelled" | "interrupted"
  stage: string | null
  cancellation_requested: number | null
  updated_at: string | null
  model: string | null
  total_tokens: number
  diff: string | null
  error: string | null
  base_commit: string | null
  pr_url: string | null
  checks: { name: string; status: string; exit_code: number | null; log: string }[]
  events: { stage: string; event: string; total_tokens: number; created_at: string }[]
}
