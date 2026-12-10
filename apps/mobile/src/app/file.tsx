import { useLocalSearchParams, router, Stack } from "expo-router";
import { Image } from "expo-image";
import { useState } from "react";
import { openExternally, useSigned } from "../lib/files";
import { Btn, Err, Loading, Screen, T } from "../ui";

/** One file: photos open here; PDFs, videos and sheets open in the phone's own apps (or the Excel editor). */
export default function FileView() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const q = useSigned(key);
  const [err, setErr] = useState<unknown>(null);
  const name = key.split("/").pop() ?? "file";
  return (
    <Screen>
      <Stack.Screen options={{ title: q.data?.title ?? "File" }} />
      <Err error={q.error ?? err} />
      {q.isLoading && <Loading />}
      {q.data?.mime.startsWith("image/") && <Image source={{ uri: q.data.url }} style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: 12 }} contentFit="contain" accessibilityLabel={q.data.title} />}
      {q.data && !q.data.mime.startsWith("image/") && <T mute>{q.data.mime.startsWith("video/") ? "Video" : q.data.mime === "application/pdf" ? "PDF" : "Excel sheet"}</T>}
      {q.data?.mime.endsWith("spreadsheetml.sheet") && <Btn label="Open in sheet editor" onPress={() => router.push({ pathname: "/excel", params: { key } })} />}
      {q.data && <Btn kind="plain" label="Open in another app / share" onPress={() => openExternally(key, name).catch(setErr)} />}
    </Screen>
  );
}
