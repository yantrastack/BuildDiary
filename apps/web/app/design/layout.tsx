/** Public for now: no login. Writes are append-only and rate-limited per visitor (see lib/design/store.ts). */
export default function DesignLayout({ children }: { children: React.ReactNode }) {
  return <main className="dz">{children}</main>;
}
