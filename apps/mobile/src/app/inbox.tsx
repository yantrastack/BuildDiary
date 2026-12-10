import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as Linking from "expo-linking";
import { View } from "react-native";
import { fmtWhen } from "@site/shared";
import { api, getServer } from "../lib/api";
import { Thumb } from "../lib/files";
import { Btn, Card, Empty, Err, Loading, Screen, T } from "../ui";

type Item = { id: number; title: string; folder: string; key: string; mime: string; by: string | null; createdAt: string; read: boolean; readError: string | null };

/** What is waiting for review. Checking a bill line by line needs a big screen, so Review opens the web app. */
export default function Inbox() {
  const q = useQuery({ queryKey: ["inbox"], queryFn: () => api<Item[]>("/inbox") });
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: "Inbox" }} />
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {q.data?.map((d) => (
        <Card key={d.id}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Thumb fileKey={d.key} mime={d.mime} size={72} />
            <View style={{ flex: 1, gap: 4 }}><T bold>{d.title}</T><T mute>{[d.folder, d.by, fmtWhen(new Date(d.createdAt))].filter(Boolean).join(" · ")}</T>
              <T mute>{d.read ? "AI has read it" : d.readError ? "AI could not read it" : "Reading…"}</T></View>
          </View>
          <Btn small label="Review on web" onPress={() => Linking.openURL(`${getServer()}/app/review/${d.id}`)} />
        </Card>
      ))}
      {q.data && !q.data.length && <Empty>Nothing to review.</Empty>}
    </Screen>
  );
}
