import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { getAI, getSetting } from "@/lib/settings";
import { AppBar } from "@/components/appbar";
import { Chat } from "./chat";

export default async function Agent() {
  const { t, can, locale } = await ctx("agent");
  const ai = await getAI();
  const web = (await getSetting("web_search")) === "1";
  const sugs = [
    "What happened on site today?", "What should we do tomorrow?",
    ...(can("money") ? ["How much do we owe dealers?", "Cement rate we paid vs market now"] : []),
    "Compare Quote A and Quote B: what is missing?", "ఈ రోజు ఎంత మంది పని చేశారు?",
  ];
  return (<>
    <AppBar title={t("AI helper")} locale={locale}><span className="chip c-mute">{ai.chat.split("/").pop()}{web ? " + web" : ""}</span></AppBar>
    <main>
      {!ai.apiKey ? <div className="card stack"><b>Add an OpenRouter key to switch on the AI helper.</b>{can("settings") ? <Link className="btn blue" href="/app/settings#ai">Open settings</Link> : <p className="note">Ask the owner to add it in Settings.</p>}</div>
        : <Chat suggestions={sugs} placeholder={locale === "te" ? "ఏదైనా అడగండి…" : "Ask anything…"} />}
    </main>
  </>);
}
