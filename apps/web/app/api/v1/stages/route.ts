import { route } from "@/lib/api";
import { getStages } from "@/lib/queries";

export const GET = route("daily.view", () => getStages());
