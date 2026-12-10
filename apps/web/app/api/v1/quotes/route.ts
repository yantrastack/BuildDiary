import { db, quotes, quoteItems, asc } from "@site/db";
import { route, noMoney } from "@/lib/api";

export const GET = route("quotes.view", async (user) => {
  const [q, items] = await Promise.all([db.select().from(quotes).orderBy(asc(quotes.id)), db.select().from(quoteItems)]);
  return q.map((x) => ({ ...noMoney(user, x, ["total"]), items: items.filter((i) => i.quoteId === x.id) }));
});
