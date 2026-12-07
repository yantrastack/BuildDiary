"use client";
import { useRef, useState, useTransition } from "react";
import { askHelper, type Turn } from "./actions";
import { Icon } from "@/components/icons";

export function Chat({ suggestions, placeholder }: { suggestions: string[]; placeholder: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [meta, setMeta] = useState<Record<number, string>>({});
  const [pending, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  function send(text: string) {
    const q = text.trim();
    if (!q || pending) return;
    const next = [...turns, { role: "user" as const, text: q }];
    setTurns(next);
    if (box.current) box.current.value = "";
    start(async () => {
      const r = await askHelper(next);
      setTurns((t) => [...t, { role: "assistant", text: r.text }]);
      setMeta((m) => ({ ...m, [next.length]: r.tools.length ? `Looked at: ${r.tools.join(", ")}` : "" }));
      requestAnimationFrame(() => end.current?.scrollIntoView({ behavior: "smooth" }));
    });
  }

  return (
    <div className="stack">
      <div className="chat" aria-live="polite">
        {!turns.length && <div className="msg ai">Ask about today&apos;s work, tomorrow&apos;s plan, dues, bills, quotes or market prices. I answer from your own records.</div>}
        {turns.map((t, i) => <div key={i} className={`msg ${t.role === "user" ? "me" : "ai"}`}>{t.text}{meta[i] && <small>{meta[i]}</small>}</div>)}
        {pending && <div className="msg ai"><span className="dots"><i /><i /><i /></span></div>}
        <div ref={end} />
      </div>
      {!turns.length && <div className="sugs">{suggestions.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}</div>}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(box.current?.value ?? ""); }}>
        <textarea ref={box} rows={1} placeholder={placeholder} aria-label="Message" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e.currentTarget.value); } }} />
        <button className="btn blue" disabled={pending} aria-label="Send"><Icon name="send" /></button>
      </form>
    </div>
  );
}
