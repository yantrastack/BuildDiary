import { useQuery } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import { api } from "../../lib/api";
import { useSession } from "../../lib/session";
import { Err, Loading, Row, Screen } from "../../ui";

export default function Docs() {
  const { t } = useSession();
  const q = useQuery({ queryKey: ["folders"], queryFn: () => api<{ id: string; label: string; hint: string | null }[]>("/docs") });
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Stack.Screen options={{ title: t("Docs") }} />
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {q.data?.map((f) => <Row key={f.id} title={t(f.label)} sub={f.hint} onPress={() => router.push(`/docs/${f.id}`)} />)}
    </Screen>
  );
}
