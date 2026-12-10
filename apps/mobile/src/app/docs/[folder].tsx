import { useInfiniteQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { FOLDERS, fmtWhen } from "@site/shared";
import { api } from "../../lib/api";
import { Thumb } from "../../lib/files";
import { Btn, Card, Empty, Err, Loading, Screen, T } from "../../ui";

type D = { id: number; title: string; key: string; mime: string; status: string; by: string | null; createdAt: string; lat: number | null; durationS: number | null };

export default function Folder() {
  const { folder } = useLocalSearchParams<{ folder: string }>();
  const q = useInfiniteQuery({ queryKey: ["docs", folder], initialPageParam: 0, getNextPageParam: (p: { next: number | null }) => p.next ?? undefined,
    queryFn: ({ pageParam }) => api<{ items: D[]; next: number | null }>(`/docs?folder=${folder}${pageParam ? `&before=${pageParam}` : ""}`) });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: FOLDERS.find((f) => f.id === folder)?.label ?? "Folder" }} />
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {items.map((d) => (
        <Card key={d.id} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Thumb fileKey={d.key} mime={d.mime} size={64} />
          <View style={{ flex: 1 }}><T bold>{d.title}</T><T mute>{[d.by, fmtWhen(new Date(d.createdAt)), d.lat != null && "📍", d.durationS != null && `${d.durationS}s`, d.status === "review" && "waiting for review"].filter(Boolean).join(" · ")}</T></View>
        </Card>
      ))}
      {!q.isLoading && !items.length && <Empty>Nothing here yet.</Empty>}
      {q.hasNextPage && <Btn kind="plain" label="More" busy={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} />}
    </Screen>
  );
}
