import { db, siteDevices } from "@site/db";
import { can } from "@site/shared";
import { route } from "@/lib/api";
import { getToday, getStages, getDues, dayNumber, inboxCount, purchasesWaiting } from "@/lib/queries";
import { getWeather } from "@/lib/weather";

export const GET = route("daily.view", async (user) => {
  const [td, stages, day, weather, devices] = await Promise.all([getToday(), getStages(), dayNumber(), getWeather(), db.select().from(siteDevices)]);
  const money = can(user, "money");
  return {
    date: td.date, day, weather,
    stage: stages.find((s) => s.status === "now") ?? null, stages: stages.length,
    log: td.log, openIssues: td.openIssues,
    present: can(user, "attendance.view") ? td.present.map(({ wage, ...p }) => (money ? { ...p, wage } : p)) : [],
    owed: money ? (await getDues()).filter((d) => d.owed > 0).reduce((a, d) => a + d.owed, 0) : null,
    inbox: can(user, "review") ? await inboxCount() : null,
    toApprove: can(user, "purchases.approve") ? (await purchasesWaiting()).filter((p) => p.status === "requested").length : null,
    site: devices.filter((d) => d.status !== "off").map((d) => ({ name: d.name, kind: d.kind, status: d.status, camera: d.camera, lastSeenAt: d.lastSeenAt })),
  };
});
