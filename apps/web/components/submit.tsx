"use client";
import { useFormStatus } from "react-dom";

export function Submit({ children, className = "btn go wide", pending = "Saving…", name, value }: { children: React.ReactNode; className?: string; pending?: string; name?: string; value?: string }) {
  const { pending: busy } = useFormStatus();
  return <button className={className} disabled={busy} name={name} value={value} aria-busy={busy}>{busy ? pending : children}</button>;
}
