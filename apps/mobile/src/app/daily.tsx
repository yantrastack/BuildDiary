import { useInfiniteQuery } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import { View } from "react-native";
import { fmtDate } from "@site/shared";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { Thumb } from "../lib/files";
import { Btn, Card, Empty, Err, H, Loading, Screen, T } from "../ui";

type Log = { id: number; date: string; done: string | null; notDone: string | null; planTomorrow: string | null; progress: number | null; weather: string | null; by: string | null; media: { id: number; key: string; mime: string }[] };

export default function Daily() {
  const { t, can } = useSession();
  const q = useInfiniteQuery({ queryKey: ["daily"], initialPageParam: 0, queryFn: ({ pageParam }) => api<{ items: Log[]; next: number | null }>(`/daily${pageParam ? `?before=${pageParam}` : ""}`),
    getNextPageParam: (p) => p.next ?? undefined });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: t("Daily updates") }} />
      {can("daily.write") && <Btn label={t("Daily update")} onPress={() => router.push("/daily-new")} />}
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {items.map((l) => (
        <Card key={l.id}>
          <H>{fmtDate(l.date)}{l.progress != null ? ` · ${l.progress}%` : ""}</H>
          {l.done && <T>{l.done}</T>}
          {l.notDone && <T mute>Not done: {l.notDone}</T>}
          {l.planTomorrow && <T mute>Tomorrow: {l.planTomorrow}</T>}
          {l.media.length > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{l.media.map((m) => <Thumb key={m.id} fileKey={m.key} mime={m.mime} />)}</View>}
          <T mute>{[l.by, l.weather].filter(Boolean).join(" · ")}</T>
        </Card>
      ))}
      {!q.isLoading && !items.length && <Empty>No updates yet.</Empty>}
      {q.hasNextPage && <Btn kind="plain" label="Older" busy={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} />}
    </Screen>
  );
}
