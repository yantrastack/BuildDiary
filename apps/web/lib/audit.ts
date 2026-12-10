import { db, auditLog } from "@site/db";

export async function audit(userId: number | null, action: string, entity: string, entityId?: number | null, detail?: unknown, d: typeof db = db) {
  await d.insert(auditLog).values({ userId, action, entity, entityId: entityId ?? null, detail: detail === undefined ? null : JSON.stringify(detail) });
}
