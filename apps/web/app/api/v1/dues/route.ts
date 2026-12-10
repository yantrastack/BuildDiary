import { route } from "@/lib/api";
import { getDues } from "@/lib/queries";

export const GET = route("money", () => getDues());
