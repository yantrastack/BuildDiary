import { db, siteDevices, deviceEvents, documents, eq, desc, and, gte, lt } from "@site/db";
import { isYmd, today, fmtWhen } from "@site/shared";
import { ctx } from "@/lib/ctx";
import { DOWN_AFTER_MS } from "@/lib/devices";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

/** Power, internet and camera at site (from the ESP32 boards) and the camera's snapshots for one day. */
export default async function Site({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { t, locale } = await ctx("daily.view");
  const q = (await searchParams).date ?? "";
  const date = isYmd(q) ? q : today();
  const from = new Date(`${date}T00:00:00+05:30`), to = new Date(from.getTime() + 864e5);
  const [devices, events, snaps] = await Promise.all([
    db.select().from(siteDevices),
    db.select({ e: deviceEvents, name: siteDevices.name }).from(deviceEvents).innerJoin(siteDevices, eq(siteDevices.id, deviceEvents.deviceId)).orderBy(desc(deviceEvents.id)).limit(20),
    db.select().from(documents).where(and(eq(documents.folder, "camera"), gte(documents.takenAt, from), lt(documents.takenAt, to))).orderBy(desc(documents.id)).limit(96),
  ]);
  const label = { up: "Online", down: "No signal", new: "Not heard yet", off: "Turned off" } as Record<string, string>;
  const cls = { up: "c-ok", down: "c-bad", new: "c-mute", off: "c-mute" } as Record<string, string>;
  return (<>
    <AppBar title="Site status" locale={locale} />
    <main className="stack">
      <div className="list">
        {devices.map((d) => (
          <div key={d.id} className="row">
            <span className={`ico ${d.status === "up" ? "ok" : d.status === "down" ? "bad" : ""}`}><Icon name={d.kind === "camera" ? "camera" : "globe"} /></span>
            <div className="main"><div className="t">{d.name}</div>
              <div className="m">{d.lastSeenAt ? `Last heard ${fmtWhen(d.lastSeenAt)}` : "Never heard"}{d.camera ? `, camera ${d.camera}` : ""}</div></div>
            <span className={`chip ${cls[d.status]}`}>{label[d.status] ?? d.status}</span>
          </div>))}
        {!devices.length && <div className="empty">No site boards yet. Add one in Settings → Site devices, then put its key on the ESP32.</div>}
      </div>
      <p className="note">A board is marked “No signal” after {DOWN_AFTER_MS / 6e4} minutes without a heartbeat: power cut or internet down at site.</p>
      {events.length > 0 && <><div className="sec-h"><h2>Recent</h2></div>
        <div className="list">{events.map(({ e, name }) => <div key={e.id} className="row"><div className="main"><div className="t">{name}: {e.kind.replace("_", " ")}</div><div className="m">{[e.detail, fmtWhen(e.createdAt)].filter(Boolean).join(", ")}</div></div></div>)}</div></>}
      <div className="sec-h"><h2>Camera, {date}</h2>
        <form><input type="date" name="date" defaultValue={date} aria-label={t("Date")} /> <button className="btn sm">Show</button></form></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
        {snaps.map((s) => <a key={s.id} href={`/api/files/${s.fileKey}`} target="_blank"><img src={`/api/files/${s.fileKey}`} alt={s.title} loading="lazy" style={{ width: "100%", borderRadius: 10, aspectRatio: "16/9", objectFit: "cover" }} />
          <div className="m">{s.takenAt?.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })}</div></a>)}
      </div>
      {!snaps.length && <div className="empty">No snapshots for this day.</div>}
    </main>
  </>);
}
