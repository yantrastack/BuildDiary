"use client";
import { useActionState } from "react";
import { addDevice } from "./actions";

/** Adds a site board and shows its key once, to type into the ESP32's config. */
export function DeviceForm() {
  const [state, action, pending] = useActionState(addDevice, null);
  return (
    <form action={action} className="form">
      {state?.key && <div className="okmsg" role="status">Key for {state.name} (shown once, copy it now): <code style={{ userSelect: "all", wordBreak: "break-all" }}>{state.key}</code></div>}
      {state?.error && <div className="err" role="alert">{state.error}</div>}
      <div className="two"><div><label htmlFor="dn">Name</label><input id="dn" name="name" required placeholder="Site watcher" /></div>
        <div><label htmlFor="dk">Kind</label><select id="dk" name="kind" defaultValue="esp32"><option value="esp32">ESP32 site watcher</option><option value="beacon">ESP32 beacon</option><option value="camera">Camera</option></select></div></div>
      <button className="btn blue" disabled={pending}>{pending ? "Adding…" : "Add board"}</button>
    </form>
  );
}
