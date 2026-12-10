import { db, loan, tranches, funding } from "@site/db";
import { route } from "@/lib/api";

export const GET = route("loan.view", async () => ({ loan: (await db.select().from(loan).get()) ?? null, tranches: await db.select().from(tranches), funding: await db.select().from(funding) }));
