"use client";

import { useState } from "react";

// "Image prompts per scene" panel: AI reads the script, may ask questions first, then writes prompts.
export default function SceneImages({ script, disabled, onUsage }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null); // { character, scenes }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function run(withAnswers) {
    setBusy(true);
    setErr("");
    try {
      const qa = withAnswers ? questions.map((q, i) => ({ q, a: answers[i] ?? "" })) : [];
      const r = await fetch("/api/scene-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, notes, qa }),
      });
      if (r.status === 401) return (window.location.href = "/login");
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      onUsage?.(data.usage);
      if (data.questions?.length) {
        setQuestions(data.questions);
        setAnswers(data.questions.map(() => ""));
        setResult(null);
      } else {
        setQuestions([]);
        setResult({ character: data.character, scenes: data.scenes ?? [] });
      }
    } catch (e) {
      setErr("สร้าง prompt ภาพไม่สำเร็จ: " + e.message);
    } finally {
      setBusy(false);
    }
  }

  const copy = (t) => navigator.clipboard.writeText(t);
  const allText = result?.scenes.map((s, i) => `#${i + 1} ${s.title}\n${s.prompt}\nNegative: ${s.negative}`).join("\n\n");

  if (!open) {
    return (
      <button className="ghost" disabled={disabled || !script} onClick={() => setOpen(true)}
        title="ให้ AI อ่านบทแล้วเขียน prompt ภาพตามเหตุการณ์ในแต่ละฉาก">🖼 สร้างภาพตามฉาก</button>
    );
  }

  return (
    <div className="card scene-images" style={{ marginTop: 12 }}>
      <div className="actions" style={{ justifyContent: "space-between" }}>
        <b>🖼 Prompt ภาพตามเหตุการณ์ในบท</b>
        <button className="ghost" onClick={() => setOpen(false)}>✕ ปิด</button>
      </div>
      <label className="muted">ความต้องการเพิ่มเติมของภาพ (ไม่ใส่ก็ได้)</label>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
        placeholder="เช่น สไตล์ภาพถ่ายสมจริง, ผมดำยาว ชุดนอนผ้าไหมสีแดง, แนวนอน 16:9, 6 ภาพ, ห้องนอนแสงเทียน..." />

      {questions.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <b>AI มีคำถามก่อนเริ่ม:</b>
          {questions.map((q, i) => (
            <div key={i} style={{ marginTop: 6 }}>
              <div>{i + 1}. {q}</div>
              <input value={answers[i] ?? ""} placeholder="ตอบ (เว้นว่าง = ให้ AI เลือกเอง)"
                onChange={(e) => setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
            </div>
          ))}
        </div>
      )}

      <div className="actions">
        {questions.length > 0 ? (
          <button onClick={() => run(true)} disabled={busy}>{busy ? "กำลังเขียน prompt..." : "ส่งคำตอบ & สร้าง prompt"}</button>
        ) : (
          <button onClick={() => run(false)} disabled={busy || !script}>
            {busy ? "AI กำลังอ่านบท..." : result ? "🔄 สร้างใหม่" : "สร้าง prompt ภาพ"}
          </button>
        )}
        {result?.scenes.length > 0 && <button className="ghost" onClick={() => copy(allText)}>📋 คัดลอกทั้งหมด</button>}
      </div>
      {err && <div className="err">{err}</div>}

      {result && (
        <div>
          {result.character && <p className="muted"><b>ตัวละคร:</b> {result.character}</p>}
          {result.scenes.map((s, i) => (
            <div key={i} className="card" style={{ marginTop: 8 }}>
              <div className="actions" style={{ justifyContent: "space-between" }}>
                <b>#{i + 1} {s.title}</b>
                <button className="ghost" onClick={() => copy(s.prompt)}>📋 prompt</button>
              </div>
              <small className="muted">{s.th}</small>
              <textarea readOnly value={s.prompt} rows={4} />
              <small className="muted">Negative: {s.negative}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
