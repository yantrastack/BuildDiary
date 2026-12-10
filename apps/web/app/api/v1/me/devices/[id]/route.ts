import { revokeDevice } from "@/lib/auth";
import { route } from "@/lib/api";

export const DELETE = route(null, async (user, _req, p) => { await revokeDevice(user.id, p.id); return { ok: true }; });
