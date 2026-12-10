import { useEffect } from "react";
import { Stack, Redirect, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider, useSession } from "../lib/session";
import { onOutboxChange, startOutbox } from "../lib/outbox";
import { registerPush, routeAlerts } from "../lib/push";
import { Loading } from "../ui";

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

function Gate() {
  const { me, ready, t } = useSession();
  const seg = useSegments();
  useEffect(() => { if (me) { const stop = startOutbox(); const off = routeAlerts(); void registerPush().catch(() => {}); return () => { stop(); off(); }; } }, [me?.id]);
  useEffect(() => onOutboxChange(() => void qc.invalidateQueries()), []); // a queued save went out: show it
  if (!ready) return <Loading />;
  if (!me && seg[0] !== "login") return <Redirect href="/login" />;
  if (me && seg[0] === "login") return <Redirect href="/" />;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: "#1F3A93" }, headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700" }, headerBackTitle: t("Back") }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={qc}>
      <SessionProvider><Gate /></SessionProvider>
      <StatusBar style="light" />
    </QueryClientProvider>
  );
}
