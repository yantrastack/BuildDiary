import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";
import { fmtDate, inr } from "@site/shared";
import { api } from "../../lib/api";
import { useSession } from "../../lib/session";
import { Btn, Card, Chip, Err, H, Loading, Row, Screen, T } from "../../ui";

type Home = { date: string; day: number | null; weather: { now: { temp: number; label: string }; days: { max: number; rainChance: number; label: string }[] } | null; stage: { name: string } | null;
  log: { done: string | null; planTomorrow: string | null; progress: number | null } | null; openIssues: { id: number; title: string; severity: string }[];
  present: { id: number; name: string; trade: string; inTime: string | null; outTime: string | null }[]; owed: number | null; inbox: number | null; toApprove: number | null;
  site: { name: string; status: string; camera: string | null }[] };

export default function HomeScreen() {
  const { t, me, can } = useSession();
  const q = useQuery({ queryKey: ["home"], queryFn: () => api<Home>("/home") });
  const h = q.data;
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {h && <>
        <Card>
          <H>{me?.name}, {fmtDate(h.date)}{h.day ? ` · Day ${h.day}` : ""}</H>
          {h.stage && <T mute>{t("Stage")}: {h.stage.name}</T>}
          {h.weather && <T mute>{h.weather.now.label} {Math.round(h.weather.now.temp)}°{h.weather.days[0] ? ` · rain ${h.weather.days[0].rainChance}%` : ""}</T>}
          {h.site.map((d) => <Chip key={d.name} label={`${d.name}: ${d.status === "up" ? "online" : d.status === "down" ? "no signal" : d.status}${d.camera ? `, camera ${d.camera}` : ""}`} tone={d.status === "up" ? "ok" : d.status === "down" ? "bad" : undefined} />)}
        </Card>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {can("daily.write") && <Btn label={t("Daily update")} onPress={() => router.push("/daily-new")} />}
          {can("issues.write") && <Btn kind="plain" label={t("Report a problem")} onPress={() => router.push("/issues")} />}
        </View>
        {h.owed != null && <Row title={`${t("To pay")}: ${inr(h.owed)}`} onPress={() => router.push("/money")} />}
        {!!h.inbox && <Row title={`${t("Inbox")}: ${h.inbox}`} sub="Waiting for review" onPress={() => router.push("/inbox")} tone="wait" />}
        {!!h.toApprove && <Row title={`${h.toApprove} purchase requests`} sub="Waiting for approval" onPress={() => router.push("/purchases")} tone="wait" />}
        <Card>
          <H>{t("Daily update")}</H>
          {h.log ? <>{h.log.done && <T>{h.log.done}</T>}{h.log.planTomorrow && <T mute>Tomorrow: {h.log.planTomorrow}</T>}{h.log.progress != null && <T mute>{h.log.progress}%</T>}</>
            : <T mute>No update yet today.</T>}
          <Btn small kind="plain" label="All updates" onPress={() => router.push("/daily")} />
        </Card>
        {can("attendance.view") && <Card><H>{t("Workers on site")} ({h.present.length})</H>
          {h.present.map((p) => <T key={p.id}>{p.name} · {p.trade} · {p.inTime ?? "–"}{p.outTime ? `–${p.outTime}` : ""}</T>)}</Card>}
        <Card><H>{t("Problems")} ({h.openIssues.length})</H>
          {h.openIssues.slice(0, 5).map((i) => <T key={i.id}>{i.severity === "high" ? "⚠️ " : ""}{i.title}</T>)}
          <Btn small kind="plain" label={t("Problems")} onPress={() => router.push("/issues")} /></Card>
      </>}
    </Screen>
  );
}
