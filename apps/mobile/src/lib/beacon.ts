import { PermissionsAndroid, Platform } from "react-native";
import { BleManager, State } from "react-native-ble-plx";

export const BEACON_NAME = "SiteDiary-Beacon"; // same as apps/firmware/site-beacon
let manager: BleManager | null = null;

/** Looks for the site's ESP32 beacon for a few seconds. True = this phone is at site. Null = Bluetooth unavailable or not allowed. */
export async function nearBeacon(seconds = 6): Promise<boolean | null> {
  try {
    if (Platform.OS === "android" && Platform.Version >= 31) {
      const r = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]);
      if (Object.values(r).some((v) => v !== "granted")) return null;
    } else if (Platform.OS === "android") {
      if ((await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION)) !== "granted") return null;
    }
    manager ??= new BleManager();
    if ((await manager.state()) !== State.PoweredOn) return null;
    return await new Promise<boolean>((resolve) => {
      const done = (v: boolean) => { manager!.stopDeviceScan(); clearTimeout(t); resolve(v); };
      const t = setTimeout(() => done(false), seconds * 1000);
      manager!.startDeviceScan(null, null, (err, d) => { if (err) done(false); else if (d?.name === BEACON_NAME || d?.localName === BEACON_NAME) done(true); });
    });
  } catch { return null; }
}
