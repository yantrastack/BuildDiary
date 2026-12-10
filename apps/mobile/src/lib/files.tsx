import { Pressable, Text } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { api } from "./api";

/** A short-lived signed link for a stored file (permission checked by the server). */
export const signed = (key: string) => api<{ url: string; mime: string; title: string }>(`/files/${key}?json=1`);
export const useSigned = (key: string) => useQuery({ queryKey: ["file", key], queryFn: () => signed(key), staleTime: 240_000 });

export function Thumb({ fileKey, mime, size = 88 }: { fileKey: string; mime: string; size?: number }) {
  const q = useSigned(fileKey);
  const img = mime.startsWith("image/");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open file" onPress={() => router.push({ pathname: "/file", params: { key: fileKey } })}
      style={{ width: size, height: size, borderRadius: 10, backgroundColor: "#DDE2EC", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {img && q.data ? <Image source={{ uri: q.data.url }} style={{ width: size, height: size }} contentFit="cover" cachePolicy="disk" recyclingKey={fileKey} />
        : <Text style={{ fontSize: 28 }}>{mime.startsWith("video/") ? "🎥" : mime === "application/pdf" ? "📄" : "📊"}</Text>}
    </Pressable>
  );
}

/** Download to the phone and hand to another app (PDF viewer, Excel, WhatsApp). */
export async function openExternally(key: string, name: string) {
  const s = await signed(key);
  const dest = new File(Paths.cache, `${Date.now()}-${name.replace(/[^\w.-]/g, "_")}`);
  const f = await File.downloadFileAsync(s.url, dest);
  await Sharing.shareAsync(f.uri, { mimeType: s.mime, dialogTitle: name });
  return f.uri;
}
