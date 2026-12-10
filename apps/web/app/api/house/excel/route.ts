import fs from "node:fs/promises";
import path from "node:path";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";

export async function GET() {
  const user = await getUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  if (!can(user, "quotes.view") || !can(user, "money")) return new Response("Not allowed", { status: 403 });
  const bytes = await fs.readFile(path.join(process.cwd(), "lib/house/house-estimate.xlsx"));
  return new Response(new Blob([bytes]), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": 'attachment; filename="house-plan-and-estimate.xlsx"', "Cache-Control": "private, no-store",
  } });
}
