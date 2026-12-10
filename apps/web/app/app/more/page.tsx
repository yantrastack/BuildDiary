import Link from "next/link";
import { PwaCard } from "@/components/pwa";
import { cookies } from "next/headers";
import { ctx } from "@/lib/ctx";
import { NAV, GROUPS } from "@/lib/nav";
import { ROLES, type Role } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";
import { setLocale, setTheme, signOut, telegramCode, telegramUnlink } from "../actions";
import { getSetting } from "@/lib/settings";

export default async function More() {
  const { t, can, user, locale } = await ctx();
  const theme = (await cookies()).get("theme")?.value ?? "";
  const allowed = NAV.filter((n) => !n.perm || can(n.perm));
  const bot = await getSetting("telegram_username");
  const [code, exp] = (user.telegramLinkCode ?? "").split("@");
  const live = code && Number(exp) > Date.now();
  return (<>
    <AppBar title={t("More")} locale={locale} />
    <main>
      <div className="list">
        <div className="row"><span className="ico"><Icon name="users" /></span><div className="main"><div className="t">{user.name}</div><div className="m">{ROLES[user.role as Role] ?? user.role}{user.hideMoney ? ", money hidden" : ""}</div></div></div>
        <form action={setLocale} className="row"><div className="main"><label htmlFor="locale">{t("Language")}</label>
          <div style={{ display: "flex", gap: 8 }}><select id="locale" name="locale" defaultValue={locale}><option value="en">English</option><option value="te">తెలుగు</option></select><button className="btn sm">{t("Save")}</button></div></div></form>
        <form action={setTheme} className="row"><div className="main"><label htmlFor="theme">{t("Theme")}</label>
          <div style={{ display: "flex", gap: 8 }}><select id="theme" name="theme" defaultValue={theme}><option value="">Follow phone</option><option value="light">Light</option><option value="dark">Dark</option></select><button className="btn sm">{t("Save")}</button></div></div></form>
      </div>
      <div className="sec"><PwaCard /></div>
      <div className="sec"><div className="sec-h"><h2>Telegram</h2></div><div className="card stack">
        {user.telegramChatId ? <><p className="note" style={{ margin: 0 }}>Connected. Ask the bot anything, send /today, photos or voice notes.</p><form action={telegramUnlink}><button className="btn sm">Disconnect</button></form></>
          : !bot ? <p className="note" style={{ margin: 0 }}>The owner has not set up the Telegram bot yet.</p>
          : live ? <><p style={{ margin: 0 }}>Open <a className="more-link" href={`https://t.me/${bot}?start=${code}`} target="_blank">@{bot}</a> and send:</p><code style={{ fontSize: 24, fontWeight: 700 }}>/link {code}</code><p className="note" style={{ margin: 0 }}>Valid for 15 minutes.</p></>
          : <form action={telegramCode}><button className="btn blue">Connect Telegram</button></form>}
      </div></div>
      {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => {
        const items = allowed.filter((n) => n.group === g);
        if (!items.length) return null;
        return (<div className="sec" key={g}><div className="sec-h"><h2>{GROUPS[g]}</h2></div><div className="list">
          {items.map((n) => <Link key={n.href} className="row" href={n.href}><span className="ico"><Icon name={n.icon} /></span><div className="main"><div className="t">{t(n.label)}</div></div></Link>)}
        </div></div>);
      })}
      <div className="sec"><form action={signOut} className="list"><button className="row"><span className="ico bad"><Icon name="logout" /></span><div className="main"><div className="t">{t("Sign out")}</div></div></button></form></div>
    </main>
  </>);
}
