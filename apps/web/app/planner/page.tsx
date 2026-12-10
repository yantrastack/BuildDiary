import type { Metadata } from "next";
import { PlannerEditor } from "@site/planner/editor";
import { getUser } from "@/lib/auth";
import { current, sceneOf } from "@/lib/planner";
import "./planner.css";
import { askPlanner, planHistory, plannerChat, rebuildPlan, restorePlan, savePlan } from "./actions";

export const metadata: Metadata = { title: "3D planner" };
export const dynamic = "force-dynamic";

/** Public for now, like /design: no login. Every save is a new version and the AI is rate-limited per visitor. */
export default async function Planner() {
  const [plan, user] = await Promise.all([current(), getUser()]);
  return (
    <PlannerEditor
      initial={sceneOf(plan)}
      version={plan.version}
      signedIn={user?.name ?? null}
      actions={{ save: savePlan, ask: askPlanner, history: planHistory, restore: restorePlan, rebuild: rebuildPlan, chat: plannerChat }}
    />
  );
}
