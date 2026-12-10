"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { askDesigner, reviewRoom, checkHouse, restoreVersion } from "./actions";
import { useName } from "./name";
import { Icon } from "@/components/icons";

export type Msg = { id: number; role: string; text: string; author: string | null; meta: string | null };
type Proposal = { room: string; id: number; version: number };

/** Chat with the design agents. History lives in the database (shared by everyone on the page), newest at the bottom. */
export function DesignChat({ thread, initial, suggestions, roomName }: { thread: string; initial: Msg[]; suggestions: string[]; roomName?: string }) {
  const [msgs, setMsgs] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [applied, setApplied] = useState<Record<number, string>>({});
  const [pending, start] = useTransition();
  const [name] = useName();
  const box = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);

  function run(label: string, call: () => Promise<{ error?: string; message?: Msg }>) {
    if (pending) return;
    setErr(null);
    setMsgs((m) => [...m, { id: -Date.now(), role: "user", text: label, author: name || "You", meta: null }]);
    start(async () => {
      const r = await call();
      if (r.error) setErr(r.error);
      if (r.message) setMsgs((m) => [...m, r.message!]);
      router.refresh();
      requestAnimationFrame(() => end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    });
  }
  const send = (text: string) => { const q = text.trim(); if (!q) return; if (box.current) box.current.value = ""; run(q, () => askDesigner(thread, q, name)); };
  const apply = (p: Proposal) => start(async () => {
    const r = await restoreVersion(p.id, name);
    setApplied((a) => ({ ...a, [p.id]: r.error ?? `Applied as v${r.version}` }));
    router.refresh();
  });

  return (
    <div className="stack">
      <div className="chat dz-chat" aria-live="polite">
        {!msgs.length && <div className="msg ai">Ask about colours, tiles, marble, furniture or sizes{roomName ? ` for ${roomName}` : ""}. I can also suggest a design: it shows up as a proposal you can preview and apply.</div>}
        {msgs.map((m) => {
          const meta = m.meta ? (JSON.parse(m.meta) as { tools?: string[]; proposals?: Proposal[] }) : null;
          return (
            <div key={m.id} className={`msg ${m.role === "assistant" ? "ai" : "me"}`}>
              {m.text}
              {meta?.proposals?.map((p) => (
                <div key={p.id} className="dz-prop">
                  <b>Proposal v{p.version} · {p.room}</b>
                  {p.room === thread
                    ? <button type="button" className="pill" onClick={() => window.dispatchEvent(new CustomEvent("design:preview", { detail: p.id }))}>Preview</button>
                    : <Link className="pill" href={`/design/${p.room}#history`}>Open room</Link>}
                  {applied[p.id] ? <span className="chip c-mute">{applied[p.id]}</span> : <button type="button" className="pill" disabled={pending} onClick={() => apply(p)}>Apply</button>}
                </div>
              ))}
              <small>{m.role === "assistant" ? `${m.author ?? "AI"}${meta?.tools?.length ? ` · looked at ${[...new Set(meta.tools)].join(", ")}` : ""}` : m.author}</small>
            </div>
          );
        })}
        {pending && <div className="msg ai"><span className="dots"><i /><i /><i /></span></div>}
        <div ref={end} />
      </div>
      {err && <div className="err">{err}</div>}
      <div className="sugs">
        {thread === "house"
          ? <button type="button" disabled={pending} onClick={() => run("Check the whole house: colours, tiles and theme.", () => checkHouse(name))}>✦ Whole-house check</button>
          : <button type="button" disabled={pending} onClick={() => run(`Review ${roomName}.`, () => reviewRoom(thread, name))}>✦ Review this room</button>}
        {suggestions.map((s) => <button key={s} type="button" disabled={pending} onClick={() => send(s)}>{s}</button>)}
      </div>
      <form className="composer dz-composer" onSubmit={(e) => { e.preventDefault(); send(box.current?.value ?? ""); }}>
        <textarea ref={box} rows={1} placeholder="Ask the designer… (Telugu or English)" aria-label="Message" maxLength={2000}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e.currentTarget.value); } }} />
        <button className="btn blue" disabled={pending} aria-label="Send"><Icon name="send" /></button>
      </form>
    </div>
  );
}
