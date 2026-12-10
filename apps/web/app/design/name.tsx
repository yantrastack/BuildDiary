"use client";
import { useSyncExternalStore } from "react";

/** The public page has no login, so each change is signed with a name typed once and kept in this browser. */
const KEY = "design-name";
const listeners = new Set<() => void>();
export function useName() {
  const name = useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => localStorage.getItem(KEY) ?? "",
    () => "",
  );
  const set = (v: string) => { localStorage.setItem(KEY, v.slice(0, 40)); listeners.forEach((l) => l()); };
  return [name, set] as const;
}

export function NameField({ signedIn }: { signedIn: string | null }) {
  const [name, setName] = useName();
  if (signedIn) return <span className="chip c-mute">Signed in as {signedIn}</span>;
  return (
    <label className="dz-name">Your name (shown in history)
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Amma" maxLength={40} />
    </label>
  );
}
