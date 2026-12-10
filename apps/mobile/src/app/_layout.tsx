import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (<>
    <Stack screenOptions={{ headerStyle: { backgroundColor: "#1F3A93" }, headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700" } }} />
    <StatusBar style="light" />
  </>);
}
