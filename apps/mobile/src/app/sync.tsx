import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { Stack } from "expo-router";
import { File } from "expo-file-system";
import { fmtWhen } from "@site/shared";
import { captures, flush, onOutboxChange, pending, remove, retry } from "../lib/outbox";
import { Btn, Card, Empty, H, Row, Screen, T } from "../ui";

/** What is saved on this phone and not sent yet, and the phone's copies of photos and videos. */
export default function Sync() {
  const [rows, setRows] = useState(pending());
  const [busy, setBusy] = useState(false);
  useEffect(() => onOutboxChange(() => setRows(pending())), []);
  const dir = captures();
  const files = dir.list().filter((f): f is File => f instanceof File);
  const mb = files.reduce((a, f) => a + (f.size ?? 0), 0) / 1048576;
  const queued = new Set(rows.flatMap((r) => r.job.files.map((f) => f.uri)));
  return (
    <Screen>
      <Stack.Screen options={{ title: "Sync" }} />
      <Btn label="Send now" busy={busy} onPress={async () => { setBusy(true); await flush(); setRows(pending()); setBusy(false); }} />
      {rows.map((r) => (
        <Card key={r.id}>
          <Row title={r.job.label} sub={`${fmtWhen(new Date(r.createdAt))}${r.job.files.length ? ` · ${r.job.done}/${r.job.files.length} files sent` : ""}`} tone={r.error ? "bad" : "wait"} />
          {r.error && <T mute>{r.error}</T>}
          {r.error && <Btn small kind="plain" label="Try again" onPress={() => retry(r.id)} />}
          {r.error && <Btn small kind="danger" label="Delete" onPress={() => Alert.alert("Delete?", "This item will not be sent.", [{ text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => remove(r.id) }])} />}
        </Card>
      ))}
      {!rows.length && <Empty>Everything is sent.</Empty>}
      <Card>
        <H>On this phone</H>
        <T mute>{files.length} photos/videos/files, {mb.toFixed(1)} MB. Sent ones can be cleared to free space.</T>
        <Btn small kind="plain" label="Clear sent files" onPress={() => { files.filter((f) => !queued.has(f.uri)).forEach((f) => f.delete()); setRows(pending()); }} />
      </Card>
    </Screen>
  );
}
