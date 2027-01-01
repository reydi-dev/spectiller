import { createHash } from "node:crypto"
import { db, type Project, type Task } from "./db"
import { model, type Usage } from "./codex"
import { getIndex } from "./analysis"
import { demoFile, demoRepository } from "./daybreak"
import { PolicyError } from "./policy-error"
import type { approvedPlan } from "./plan"

export const maxBudget = 12_000

// One row per call, including failed attempts. Codex reports cumulative totals within a call.
export function trackAnalysis(taskId: number, stage: "criteria" | "plan" | "translation") {
  const { lastInsertRowid } = db.prepare("INSERT INTO analysis_usage (task_id, stage) VALUES (?, ?)")
    .run(taskId, stage)
  const update = db.prepare(`
    UPDATE analysis_usage SET model = ?, input_tokens = ?, output_tokens = ?, total_tokens = ? WHERE id = ?
  `)
  return (actualModel: string, usage: Usage) => {
    update.run(actualModel, usage.inputTokens, usage.outputTokens, usage.totalTokens, lastInsertRowid)
  }
}

function rates() {
  const input = process.env.SPECTILLER_INPUT_USD_PER_MILLION
  const output = process.env.SPECTILLER_OUTPUT_USD_PER_MILLION
  if (process.env.SPECTILLER_RATE_MODEL !== model || !input?.trim() || !output?.trim()) return null
  const values = [Number(input), Number(output)]
  if (!values.every(value => Number.isFinite(value) && value >= 0 && value <= 1_000_000)) return null
  return { input: values[0], output: values[1] }
}

function estimateUsd(input: number, output: number, price: ReturnType<typeof rates>) {
  return price ? (input * price.input + output * price.output) / 1_000_000 : null
}

export function estimate(project: Project, task: Task, approved: ReturnType<typeof approvedPlan>) {
  const { spec, plan } = approved
  const files = JSON.parse(getIndex(project.id)!.files) as { path: string; bytes?: number }[]
  const file = files.find(item => item.path === demoFile)
  // Older indexes lack byte sizes. Use an explicit fallback until the next refresh.
  const sourceBytes = file?.bytes ?? 4096
  const requestBytes = Buffer.byteLength(JSON.stringify({ spec, steps: plan.steps }))
  const price = rates()
  // The upper scenario includes a second edit/check exchange and a longer explanation.
  const lowInput = 1200 + Math.ceil((requestBytes + sourceBytes) / 4)
  const highInput = 2200 + Math.ceil((requestBytes + sourceBytes) / 2) * 2
  const lowOutput = 250 + 100 * plan.steps.length
  const highOutput = 900 + 400 * plan.steps.length
  const quote = {
    model, planId: plan.id, specId: spec.id, revision: spec.revision,
    sourceBytes, fallback: file?.bytes === undefined, requestBytes, price,
    low: { input: lowInput, output: lowOutput, usd: estimateUsd(lowInput, lowOutput, price) },
    high: { input: highInput, output: highOutput, usd: estimateUsd(highInput, highOutput, price) },
  }
  // The server recomputes this at Start. The browser never supplies trusted token estimates.
  const key = createHash("sha256").update(JSON.stringify([project.id, task, quote, plan.steps])).digest("hex")
  return { ...quote, key }
}

type Estimate = ReturnType<typeof estimate>
type Entry = { model: string | null; input: number | null; output: number | null; total: number | null }

function summarize(rows: Entry[]) {
  const total = rows.reduce((sum, row) => sum + (row.total ?? 0), 0)
  const missing = rows.filter(row => row.total === null).length
  const split = rows.every(row => row.input !== null && row.output !== null)
  const input = split ? rows.reduce((sum, row) => sum + row.input!, 0) : null
  const output = split ? rows.reduce((sum, row) => sum + row.output!, 0) : null
  const usd = input !== null && output !== null && rows.every(row => row.model === model)
    ? estimateUsd(input, output, rates()) : null
  return { total, input, output, missing, usd, attempts: rows.length }
}

export function usageFor(project: Project, task: Task, approved: ReturnType<typeof approvedPlan> | null) {
  const analysis = db.prepare(`
    SELECT model, input_tokens AS input, output_tokens AS output, total_tokens AS total
    FROM task_reviews WHERE task_id = ? AND model IS NOT NULL
    UNION ALL
    SELECT model, input_tokens, output_tokens, total_tokens FROM analysis_usage WHERE task_id = ?
  `).all(task.id, task.id) as Entry[]
  const runs = db.prepare(`
    SELECT r.id, s.status, s.stage, r.error, r.model, e.input_tokens AS input, e.output_tokens AS output,
      CASE WHEN r.model IS NULL THEN NULL ELSE r.total_tokens END AS total, e.estimate
    FROM runs r JOIN run_state s ON s.id = r.id LEFT JOIN run_estimates e ON e.run_id = r.id
    WHERE r.task_id = ? ORDER BY r.rowid DESC
  `).all(task.id) as (Entry & { id: string; status: string; stage: string | null; error: string | null; estimate: string | null })[]
  const attempts = runs.map(run => {
    const saved = run.estimate ? JSON.parse(run.estimate) as Estimate & { budget: number } : null
    const usd = saved && run.model === saved.model && run.input !== null && run.output !== null
      ? estimateUsd(run.input, run.output, saved.price) : null
    return { ...run, estimate: saved, usd }
  })
  return {
    estimate: approved && project.repository === demoRepository ? estimate(project, task, approved) : null,
    analysis: summarize(analysis), execution: summarize(runs), total: summarize([...analysis, ...runs]), attempts,
  }
}

export function acceptEstimate(project: Project, task: Task, approved: ReturnType<typeof approvedPlan>,
  key: unknown, budget: unknown) {
  const current = estimate(project, task, approved)
  if (key !== current.key) throw new PolicyError("Estimate changed. Refresh usage before starting.")
  if (typeof budget !== "number" || !Number.isInteger(budget) || budget < 1 || budget > maxBudget) {
    throw new PolicyError("Enter a whole token budget from 1 to 12,000.")
  }
  return { ...current, budget }
}
