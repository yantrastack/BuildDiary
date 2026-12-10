import { IssuePatch } from "@site/shared";
import { route, body } from "@/lib/api";
import { setIssueStatus } from "@/lib/site";

export const PATCH = route("issues.write", async (user, req, p) => setIssueStatus(user, Number(p.id), (await body(req, IssuePatch)).status));
