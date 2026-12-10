import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { inr } from "@site/shared";
import { api } from "../../lib/api";
import { useSession } from "../../lib/session";
import { Card, Empty, Err, H, Loading, Row, Screen, T } from "../../ui";

type Due = { id: number; name: string; phone: string | null; owed: number };

export default function Money() {
  const { t } = useSession();
  const q = useQuery({ queryKey: ["dues"], queryFn: () => api<Due[]>("/dues") });
  const owed = (q.data ?? []).reduce((a, d) => a + Math.max(0, d.owed), 0);
  return (
    <Screen refreshing={q.isRefetching} onRefresh={q.refetch}>
      <Err error={q.error} />
      {q.isLoading && <Loading />}
      {q.data && <Card><H>{t("To pay")}: {inr(owed)}</H><T mute>Payments are saved online only, so nobody pays from old numbers.</T></Card>}
      {q.data?.map((d) => <Row key={d.id} title={d.name} sub={d.owed > 0 ? `Owe ${inr(d.owed)}` : d.owed < 0 ? `Advance ${inr(-d.owed)}` : "Settled"} tone={d.owed > 0 ? "wait" : "ok"} onPress={() => router.push(`/khata/${d.id}`)} />)}
      {q.data && !q.data.length && <Empty>No dealers yet.</Empty>}
    </Screen>
  );
}
