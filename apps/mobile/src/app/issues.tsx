import { useState } from "react";
import { Alert, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { IssueInput, fmtWhen } from "@site/shared";
import { api } from "../lib/api";
import { pick } from "../lib/capture";
import { enqueue, type LocalFile } from "../lib/outbox";
import { Thumb } from "../lib/files";
import { useSession } from "../lib/session";
import { Btn, Card, Chip, Choice, Empty, Err, Field, H, Loading, Screen, T } from "../ui";

type Issue = { id: number; title: string; details: string | null; severity: string; status: string; assignedTo: string | null; by: string | null; createdAt: string; media: { id: number; key: string; mime: string }[] };

export default function Issues() {
  const { t, can } = useSession();
  const q = useQuery({ queryKey: ["issues"], queryFn: () => api<Issue[]>("/issues") });
  const [title, setTitle] = useState(""), [details, setDetails] = useState(""), [who, setWho] = useState("");
  const [sev, setSev] = useState<"high" | "medium" | "low">("medium");
  const [photos, setPhotos] = useState<LocalFile[]>([]);
  const [err, setErr] = useState<string | null>(null);

  function report() {
    const r = IssueInput.safeParse({ title, details, severity: sev, assignedTo: who });
    if (!r.success) return setErr(r.error.issues[0]?.message ?? "Write what is wrong.");
    enqueue({ label: `Problem: ${title}`, request: { method: "POST", path: "/issues", body: r.data }, linkType: "issue", files: photos.map((p) => ({ ...p, title: `Problem: ${title}` })) });
    setTitle(""); setDetails(""); setWho(""); setPhotos([]); setErr(null);
    setTimeout(() => q.refetch(), 2500);
  }
  async function toggle(i: Issue) {
    try { await api(`/issues/${i.id}`, { method: "PATCH", body: { status: i.status === "open" ? "resolved" : "open" } }); q.refetch(); }
    catch (e) { Alert.alert("Not saved", (e as Error).message); }
  }
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: t("Problems") }} />
      {can("issues.write") && <Card>
        <H>{t("Report a problem")}</H>
        <Field label="What is wrong?" value={title} onChangeText={setTitle} />
        <Field label="Details" value={details} onChangeText={setDetails} multiline />
        <Choice value={sev} options={[["high", "Urgent"], ["medium", "This week"], ["low", "Small"]]} onChange={setSev} />
        <Field label="Who should fix it?" value={who} onChangeText={setWho} />
        <Btn kind="plain" label={`📷 ${t("Take photo")}${photos.length ? ` (${photos.length})` : ""}`} onPress={async () => { try { setPhotos([...photos, ...(await pick("camera", "photos"))]); } catch (e) { setErr((e as Error).message); } }} />
        <Err error={err} />
        <Btn label={t("Save")} onPress={report} disabled={!title.trim()} />
      </Card>}
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {q.data?.map((i) => (
        <Card key={i.id}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Chip label={i.status === "open" ? i.severity : "resolved"} tone={i.status !== "open" ? "ok" : i.severity === "high" ? "bad" : "wait"} /><T bold>{i.title}</T></View>
          {i.details && <T mute>{i.details}</T>}
          {i.media.length > 0 && <View style={{ flexDirection: "row", gap: 6 }}>{i.media.map((m) => <Thumb key={m.id} fileKey={m.key} mime={m.mime} />)}</View>}
          <T mute>{[i.by, i.assignedTo && `with ${i.assignedTo}`, fmtWhen(new Date(i.createdAt))].filter(Boolean).join(" · ")}</T>
          {can("issues.write") && <Btn small kind="plain" label={i.status === "open" ? "Mark fixed" : "Reopen"} onPress={() => toggle(i)} />}
        </Card>
      ))}
      {q.data && !q.data.length && <Empty>No problems reported.</Empty>}
    </Screen>
  );
}
