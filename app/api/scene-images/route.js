import Anthropic from "@anthropic-ai/sdk";
import { usageCost } from "@/lib/pricing";
import { IMAGE_SKILL, IMAGE_SCHEMA } from "@/lib/imageSkill";

export const runtime = "nodejs";
export const maxDuration = 300;

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

// POST {text, notes, qa:[{q,a}]} → {questions, character, scenes, usage}
export async function POST(req) {
  const { text, notes, qa } = await req.json();
  if (!text?.trim()) return Response.json({ error: "ยังไม่มีบท" }, { status: 400 });

  let content = `<script>\n${text}\n</script>\n\n<creator_notes>\n${notes?.trim() || "(none)"}\n</creator_notes>`;
  if (qa?.length) {
    content += `\n\n<answers>\n${qa.map((x) => `Q: ${x.q}\nA: ${x.a || "(no answer — your choice)"}`).join("\n\n")}\n</answers>`;
  }

  try {
    const msg = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: { type: "json_schema", schema: IMAGE_SCHEMA } },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: IMAGE_SKILL,
      messages: [{ role: "user", content }],
    });
    if (msg.stop_reason === "refusal") return Response.json({ error: "โมเดลปฏิเสธคำขอนี้" }, { status: 422 });
    const raw = msg.content.find((b) => b.type === "text")?.text ?? "{}";
    const data = JSON.parse(raw);
    // only one round of questions: after answers, never return questions alone
    if (qa?.length) data.questions = [];
    return Response.json({ ...data, usage: usageCost(msg) });
  } catch (err) {
    console.error(err);
    return Response.json({ error: err.message || "เกิดข้อผิดพลาด" }, { status: 500 });
  }
}
