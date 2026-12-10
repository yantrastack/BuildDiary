import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { api } from "./api";

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

/**
 * Ask for alert permission and register this phone's Expo push token with the server.
 * Needs an EAS project id (run `eas init` once); without it, alerts stay off and everything else works.
 */
export async function registerPush(): Promise<string | null> {
  if (!Device.isDevice) return "Alerts need a real phone (not a simulator).";
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return "Alerts are not set up yet: the owner must run `eas init` for the app.";
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("default", { name: "Site alerts", importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return "Alerts are off. Allow notifications for Site Diary in phone settings.";
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api("/push/subscribe", { method: "POST", body: { kind: "expo", token, deviceName: Device.deviceName ?? Device.modelName ?? null } });
  return null;
}

/** Tapping an alert opens the matching screen (alerts carry web paths like /app/issues). */
export function routeAlerts() {
  const open = (url?: string) => {
    if (!url) return;
    const map: [RegExp, string][] = [[/^\/app\/issues/, "/issues"], [/^\/app\/site/, "/site"], [/^\/app\/purchases/, "/purchases"], [/^\/app\/review|^\/app\/inbox/, "/inbox"], [/^\/app\/daily/, "/daily"]];
    router.push((map.find(([re]) => re.test(url))?.[1] ?? "/") as never);
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) open(last.notification.request.content.data?.url as string);
  const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data?.url as string));
  return () => sub.remove();
}
