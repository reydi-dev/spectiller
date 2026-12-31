import { randomUUID } from "node:crypto"
import { runCodex } from "@/lib/codex"
import { db } from "@/lib/db"

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get("origin")
  if (origin && origin !== `http://${request.headers.get("host")}`) {
    return Response.json({ error: "Use the local project page." }, { status: 403 })
  }
  const id = Number((await params).id)
  if (!Number.isSafeInteger(id) || !db.prepare("SELECT id FROM projects WHERE id = ?").get(id)) {
    return Response.json({ error: "Project not found." }, { status: 404 })
  }

  // A fresh value proves the model received the tool result during this request.
  const value = randomUUID()
  try {
    const result = await runCodex("Call connection_check once and return only its exact value.", [{
      name: "connection_check",
      description: "Return a temporary test value.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      run: async () => value,
    }])
    if (result.text.trim() !== value) throw new Error("Tool result mismatch.")
    const { inputTokens, outputTokens, totalTokens } = result.usage
    db.prepare(`
      INSERT INTO ai_checks (project_id, model, input_tokens, output_tokens, total_tokens)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, result.model, inputTokens, outputTokens, totalTokens)
    return Response.json({ model: result.model, input_tokens: inputTokens,
      output_tokens: outputTokens, total_tokens: totalTokens })
  } catch {
    return Response.json({
      error: "Codex connection failed. Check your ChatGPT login with codex login status, model access and network connection.",
    }, { status: 502 })
  }
}
