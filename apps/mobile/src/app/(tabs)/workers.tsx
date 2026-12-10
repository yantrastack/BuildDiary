import { useState } from "react";
import { Alert, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { nowTime, today, inr } from "@site/shared";
import { api } from "../../lib/api";
import { enqueue } from "../../lib/outbox";
import { here } from "../../lib/capture";
import { nearBeacon } from "../../lib/beacon";
import { useSession } from "../../lib/session";
import { Btn, Card, Chip, Empty, Err, Field, H, Loading, Row, Screen, T } from "../../ui";

type Mark = { inTime: string | null; outTime: string | null; wage?: number; method: string; onSite: boolean | null };
type W = { id: number; name: string; trade: string; active: boolean; dailyWage?: number; mark: Mark | null };

/** Attendance: one tap for in / out. Queued offline with the time it happened; proof of place from the site beacon, else GPS. */
export default function Workers() {
  const { t, can } = useSession();
  const qc = useQueryClient();
  const date = today();
  const q = useQuery({ queryKey: ["workers", date], queryFn: () => api<{ workers: W[]; canMark: boolean }>(`/workers?date=${date}`) });
  const [local, setLocal] = useState<Record<number, Partial<Mark>>>({});
  const [proof, setProof] = useState<{ method: "beacon" | "gps" | "tap"; onSite: boolean | null; lat?: number; lng?: number } | null>(null);
  const [checking, setChecking] = useState(false);
  const [name, setName] = useState(""), [trade, setTrade] = useState("");

  async function check() {
    setChecking(true);
    const [b, pos] = await Promise.all([nearBeacon(), here()]);
    setProof(b ? { method: "beacon", onSite: true, ...pos } : pos ? { method: "gps", onSite: null, ...pos } : { method: "tap", onSite: null });
    setChecking(false);
  }

  function mark(w: W, what: "in" | "out" | "absent") {
    const at = nowTime();
    setLocal((l) => ({ ...l, [w.id]: what === "absent" ? { inTime: null, outTime: null } : what === "in" ? { inTime: at } : { outTime: at } }));
    enqueue({ label: `${w.name}: ${what} ${at}`, files: [], request: { method: "POST", path: "/attendance",
      body: { workerId: w.id, date, what, at, method: proof?.method ?? "tap", onSite: proof?.onSite ?? null, lat: proof?.lat ?? null, lng: proof?.lng ?? null } } });
    setTimeout(() => qc.invalidateQueries({ queryKey: ["workers"] }), 3000);
  }

  async function add() {
    try { await api("/workers", { method: "POST", body: { name, trade: trade || undefined } }); setName(""); setTrade(""); q.refetch(); }
    catch (e) { Alert.alert("Not added", (e as Error).message); }
  }

  const list = q.data?.workers.filter((w) => w.active) ?? [];
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Err error={q.error} />
      {can("attendance.mark") && <Card>
        <T bold>{proof ? (proof.method === "beacon" ? "✅ At site (beacon found)" : proof.method === "gps" ? "📍 Location saved (no beacon)" : "Location off: marks are by tap only") : "Check you are at site before marking."}</T>
        <Btn small kind="plain" label={checking ? "Checking…" : "Check at site"} onPress={check} busy={checking} />
      </Card>}
      {q.isLoading && <Loading />}
      {list.map((w) => {
        const m = { ...w.mark, ...local[w.id] } as Mark;
        return (
          <Card key={w.id}>
            <Row title={w.name} sub={`${w.trade}${w.dailyWage != null ? ` · ${inr(w.dailyWage)}/day` : ""}`}
              right={m.inTime ? <Chip tone="ok" label={`${m.inTime}${m.outTime ? `–${m.outTime}` : ""}`} /> : <Chip label="Not marked" />} />
            {q.data?.canMark && <View style={{ flexDirection: "row", gap: 8 }}>
              {!m.inTime && <Btn small label={t("In")} onPress={() => mark(w, "in")} />}
              {m.inTime && !m.outTime && <Btn small label={t("Out")} onPress={() => mark(w, "out")} />}
              {m.inTime && <Btn small kind="plain" label="Absent" onPress={() => mark(w, "absent")} />}
            </View>}
          </Card>
        );
      })}
      {!q.isLoading && !list.length && <Empty>No workers yet.</Empty>}
      {can("attendance.mark") && <Card><H>Add a worker</H>
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="Work (mason, helper…)" value={trade} onChangeText={setTrade} />
        <Btn label="Add" onPress={add} disabled={!name.trim()} /></Card>}
    </Screen>
  );
}
