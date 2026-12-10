import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { View } from "react-native";
import { fmtWhen } from "@site/shared";
import { api } from "../lib/api";
import { Thumb } from "../lib/files";
import { Card, Chip, Empty, Err, H, Loading, Row, Screen, T } from "../ui";

type Site = { devices: { id: number; kind: string; name: string; status: string; camera: string | null; lastSeenAt: string | null }[];
  events: { id: number; kind: string; detail: string | null; createdAt: string; name: string }[]; snapshots: { id: number; key: string; takenAt: string }[] };

/** Power, internet and camera at site from the ESP32 boards, and today's camera snapshots. Live view and talk-back stay in the camera's own app. */
export default function SiteStatus() {
  const q = useQuery({ queryKey: ["site"], queryFn: () => api<Site>("/site"), refetchInterval: 60_000 });
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: "Site status" }} />
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {q.data?.devices.map((d) => <Row key={d.id} title={d.name} sub={d.lastSeenAt ? `Last heard ${fmtWhen(new Date(d.lastSeenAt))}` : "Never heard"} tone={d.status === "up" ? "ok" : d.status === "down" ? "bad" : undefined}
        right={<Chip label={d.status === "up" ? (d.camera ? `online · cam ${d.camera}` : "online") : d.status === "down" ? "no signal" : d.status} tone={d.status === "up" ? "ok" : d.status === "down" ? "bad" : undefined} />} />)}
      {q.data && !q.data.devices.length && <Empty>No site boards yet. The owner adds them in web Settings → Site devices.</Empty>}
      {!!q.data?.snapshots.length && <Card><H>Camera today</H>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{q.data.snapshots.map((s) => <View key={s.id}><Thumb fileKey={s.key} mime="image/jpeg" size={104} />
          <T mute>{new Date(s.takenAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</T></View>)}</View></Card>}
      {!!q.data?.events.length && <Card><H>Recent</H>{q.data.events.map((e) => <T key={e.id}>{e.name}: {e.kind.replace("_", " ")} · {fmtWhen(new Date(e.createdAt))}</T>)}</Card>}
    </Screen>
  );
}
