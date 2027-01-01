import { posix } from "node:path"
import { readSnapshot } from "./checkout"
import { db, type Project, type Task } from "./db"
import { demoCommit, demoRepository } from "./daybreak"

type Kind = "code" | "test" | "docs"
type FileIndex = { path: string; kind: Kind; terms: string[]; imports: string[]; bytes?: number }
type Snapshot = {
  repository: string; branch: string; revision: string; indexed_at: string; files: string
}

const ignored = /(^|\/)(?:\.[^/]+|node_modules|dist|build|out|coverage|vendor|generated|secrets?|credentials?|private|fixtures?)(?:\/|$)/i
const sensitive = /(?:secret|credential|password|token|private[-_]?key|\.generated\.|\.min\.|\.d\.ts$)/i
const secretValue = /(?:-----BEGIN [^\n]+PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-|AKIA)[\w-]{12,}|(?:password|secret|api[_-]?key|token)\s*[:=]\s*["'][^"']+)/i
const stopWords = new Set("the a an and for to of on in is are when with from this that should must only it use all as be by".split(" "))

function words(value: string) {
  const tokens = value.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}]{2,}/gu) ?? []
  return [...new Set(tokens.filter(word => !stopWords.has(word) && word.length < 40))]
}

function classify(path: string): Kind | undefined {
  if (ignored.test(path) || sensitive.test(path)) return
  if (/\.mdx?$/i.test(path)) return "docs"
  if (!/\.(?:[cm]?[jt]sx?|vue|css|html|py|go|rs|java|rb|php|swift)$/i.test(path)) return
  return /(?:^|\/)(?:tests?|__tests__|specs?|e2e)\/|(?:^|[./_-])(?:test|spec|check)(?:[./_-]|$)/i.test(path)
    ? "test" : "code"
}

export async function refreshIndex(project: Project) {
  return readSnapshot(project, async source => {
    const previous = getIndex(project.id)
    const files: FileIndex[] = []
    let bytes = 0
    for (const entry of source.entries) {
      const match = entry.match(/^100644 blob ([a-f0-9]+)\s+(\d+)\t(.+)$/)
      if (!match) continue
      const [, hash, size, path] = match
      const kind = classify(path)
      if (!kind || Number(size) > 128_000) continue
      bytes += Number(size)
      if (bytes > 8_000_000 || files.length >= 1000) throw new Error("Repository exceeds the indexing limit.")
      const text = await source.readBlob(hash)
      if (text.includes("\0") || secretValue.test(text) || /@generated|do not edit/i.test(text)) continue
      const imports = [...text.matchAll(/(?:from\s*|import\s*|require\()["'](\.\.?\/[^"']+)["']/g)]
        .map(m => posix.join(posix.dirname(path), m[1]))
      files.push({ path, kind, terms: words(text), imports, bytes: Number(size) })
    }
    if (!files.length) throw new Error("No eligible files were found.")
    // Replace the previous index only after every eligible blob has been read successfully.
    const indexed_at = new Date().toISOString()
    db.prepare(`
      INSERT INTO repository_indexes VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(project_id) DO UPDATE SET repository = excluded.repository,
        branch = excluded.branch, revision = excluded.revision,
        indexed_at = excluded.indexed_at, files = excluded.files
    `).run(project.id, project.repository, source.branch, source.revision, indexed_at, JSON.stringify(files))
    return { changed: !!previous && previous.revision !== source.revision, revision: source.revision }
  }, project.repository === demoRepository ? demoCommit : undefined)
}

export function getIndex(projectId: number) {
  return db.prepare("SELECT * FROM repository_indexes WHERE project_id = ?").get(projectId) as Snapshot | undefined
}

export async function reviewEvidence(project: Project, task: Task) {
  const index = getIndex(project.id)
  if (!index || index.repository !== project.repository) return
  const report = analyzeTask(index, task, true)
  const selected = report.evidence.slice(0, 6)
  if (!selected.some(file => file.kind === "code")) return { revision: index.revision, sources: [] }
  const sources = await readSnapshot(project, async source => {
    const files = []
    for (const file of selected) {
      const entry = source.entries.find(value => value.endsWith("\t" + file.path))
      const hash = entry?.match(/^100644 blob ([a-f0-9]+)\s/)?.[1]
      if (!hash) continue
      const text = await source.readBlob(hash)
      if (secretValue.test(text) || text.includes("\0")) continue
      const allLines = text.split("\n")
      const lines = allLines.slice(0, 160)
      files.push({ ...file, lines, truncated: lines.length < allLines.length })
    }
    return files
  }, index.revision)
  return { revision: index.revision, sources }
}

export function analyzeTask(index: Snapshot, task: Task, deep: boolean) {
  const files: FileIndex[] = JSON.parse(index.files)
  const query = words(task.title + " " + task.description)
  const ranked = files.map(file => {
    const pathTerms = words(file.path)
    const matched = query.filter(term => pathTerms.includes(term) || file.terms.includes(term))
    const score = matched.length + matched.filter(term => pathTerms.includes(term)).length * 2
    return { file, matched, score }
  }).sort((a, b) => b.score - a.score)
  const direct = ranked.filter(item => item.score > 0)
  const selected = direct.slice(0, deep ? 12 : 4)
  if (deep) {
    // Follow local imports in both directions to include callers and dependencies.
    const paths = new Set(selected.map(item => item.file.path.replace(/\.[^.]+$/, "")))
    const imports = new Set(selected.flatMap(item => item.file.imports))
    for (const item of ranked) {
      const path = item.file.path.replace(/\.[^.]+$/, "")
      if (!selected.includes(item) && (imports.has(path) || imports.has(item.file.path) ||
        item.file.imports.some(value => paths.has(value.replace(/\.[^.]+$/, ""))))) {
        selected.push(item)
      }
    }
  }
  const evidence = selected.slice(0, 20).map(({ file, matched }) => ({
    path: file.path, kind: file.kind, matched,
    url: `${index.repository}/blob/${index.revision}/${file.path.split("/").map(encodeURIComponent).join("/")}`,
  }))
  const missing = (["code", "test", "docs"] as const).filter(kind => !evidence.some(file => file.kind === kind))
  return { revision: index.revision, branch: index.branch, indexed_at: index.indexed_at, evidence, missing }
}
