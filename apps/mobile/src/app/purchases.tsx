import { useState } from "react";
import { Alert, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { PurchaseInput, fmtDate, inr } from "@site/shared";
import { api } from "../lib/api";
import { enqueue } from "../lib/outbox";
import { useSession } from "../lib/session";
import { Btn, Card, Chip, Empty, Err, Field, H, Loading, Screen, T } from "../ui";

type P = { id: number; item: string; qty: number; unit: string; status: string; neededBy: string | null; dealer: string | null; rate?: number | null; note: string | null; by: string | null };
const NEXT: Record<string, ("approved" | "ordered" | "delivered")[]> = { requested: ["approved"], approved: ["ordered", "delivered"], ordered: ["delivered"] };

export default function Purchases() {
  const { can } = useSession();
  const q = useQuery({ queryKey: ["purchases"], queryFn: () => api<P[]>("/purchases") });
  const [item, setItem] = useState(""), [qty, setQty] = useState(""), [unit, setUnit] = useState("bags"), [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function request() {
    const r = PurchaseInput.safeParse({ item, qty: Number(qty), unit, note });
    if (!r.success) return setErr("Add the item and how much.");
    enqueue({ label: `Need ${qty} ${unit} ${item}`, request: { method: "POST", path: "/purchases", body: r.data }, files: [] });
    setItem(""); setQty(""); setNote(""); setErr(null);
    setTimeout(() => q.refetch(), 2500);
  }
  async function move(p: P, to: string) {
    try { await api(`/purchases/${p.id}`, { method: "PATCH", body: { to, receivedQty: to === "delivered" ? p.qty : null } }); q.refetch(); }
    catch (e) { Alert.alert("Not saved", (e as Error).message); }
  }
  const allowed = (to: string) => (to === "delivered" ? can("purchases.receive") : can("purchases.approve"));
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: "Purchases" }} />
      {can("purchases.request") && <Card>
        <H>Ask for material</H>
        <Field label="Item" value={item} onChangeText={setItem} placeholder="Cement, 8mm steel…" />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="How much" value={qty} onChangeText={setQty} keyboardType="decimal-pad" /></View>
          <View style={{ flex: 1 }}><Field label="Unit" value={unit} onChangeText={setUnit} /></View>
        </View>
        <Field label="Note" value={note} onChangeText={setNote} />
        <Err error={err} />
        <Btn label="Send request" onPress={request} disabled={!item.trim() || !qty} />
      </Card>}
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {q.data?.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Chip label={p.status} tone={p.status === "delivered" ? "ok" : p.status === "cancelled" ? undefined : "wait"} /><T bold>{p.qty} {p.unit} {p.item}</T></View>
          <T mute>{[p.by, p.neededBy && `by ${fmtDate(p.neededBy, true)}`, p.dealer, p.rate != null && `${inr(p.rate)}/${p.unit}`, p.note].filter(Boolean).join(" · ")}</T>
          <View style={{ flexDirection: "row", gap: 8 }}>{(NEXT[p.status] ?? []).filter(allowed).map((to) => <Btn key={to} small kind="plain" label={to === "approved" ? "Approve" : to === "ordered" ? "Ordered" : "Received"} onPress={() => move(p, to)} />)}</View>
        </Card>
      ))}
      {q.data && !q.data.length && <Empty>No requests.</Empty>}
    </Screen>
  );
}
