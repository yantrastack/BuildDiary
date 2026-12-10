import { useState } from "react";
import { Alert, View } from "react-native";
import { router, Stack } from "expo-router";
import { Image } from "expo-image";
import { DailyInput, today } from "@site/shared";
import { pick } from "../lib/capture";
import { enqueue, type LocalFile } from "../lib/outbox";
import { useSession } from "../lib/session";
import { Btn, Card, Err, Field, Screen } from "../ui";

/** Daily update with geotagged photos. Checked with the same rules as the server, then queued: works with no signal at site. */
export default function NewDaily() {
  const { t } = useSession();
  const [f, setF] = useState({ done: "", notDone: "", planTomorrow: "", materialsUsed: "", weather: "", progress: "" });
  const [photos, setPhotos] = useState<LocalFile[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  function save() {
    const body = { date: today(), done: f.done, notDone: f.notDone, planTomorrow: f.planTomorrow, materialsUsed: f.materialsUsed, weather: f.weather,
      progress: f.progress === "" ? null : Math.max(0, Math.min(100, Math.round(Number(f.progress)))) };
    const r = DailyInput.safeParse(body);
    if (!r.success) return setErr(r.error.issues[0]?.message ?? "Check the details.");
    if (!f.done.trim() && !photos.length) return setErr("Write what was done, or add a photo.");
    enqueue({ label: `Daily update ${body.date}`, request: { method: "POST", path: "/daily", body: r.data }, linkType: "daily", files: photos.map((p) => ({ ...p, title: `Daily ${body.date}` })) });
    Alert.alert("Saved", "Saved on this phone and sending.");
    router.back();
  }
  return (
    <Screen>
      <Stack.Screen options={{ title: t("Daily update") }} />
      <Card>
        <Field label="What was done today" value={f.done} onChangeText={set("done")} multiline />
        <Field label="Not done / problems" value={f.notDone} onChangeText={set("notDone")} multiline />
        <Field label="Plan for tomorrow" value={f.planTomorrow} onChangeText={set("planTomorrow")} multiline />
        <Field label="Materials used" value={f.materialsUsed} onChangeText={set("materialsUsed")} />
        <Field label="Weather" value={f.weather} onChangeText={set("weather")} />
        <Field label="Stage progress %" value={f.progress} onChangeText={set("progress")} keyboardType="number-pad" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {photos.map((p) => p.mime.startsWith("image/") ? <Image key={p.uri} source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: 8 }} accessibilityLabel="Photo" /> : null)}
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn kind="plain" label={`📷 ${t("Take photo")}`} onPress={async () => { try { setPhotos([...photos, ...(await pick("camera", "photos"))]); } catch (e) { setErr((e as Error).message); } }} />
          <Btn kind="plain" label="🎥 Video" onPress={async () => { try { setPhotos([...photos, ...(await pick("video", "photos"))]); } catch (e) { setErr((e as Error).message); } }} />
        </View>
        <Err error={err} />
        <Btn label={t("Save")} onPress={save} />
      </Card>
    </Screen>
  );
}
