import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

export default async function Denied() {
  const { t, locale } = await ctx();
  return (<>
    <AppBar title={t("You can't open this page")} locale={locale} />
    <main><div className="locked"><span className="ico"><Icon name="lock" /></span><h2 style={{ fontSize: 20 }}>{t("You can't open this page")}</h2><p>{t("Ask the owner if you need it.")}</p><Link className="btn" href="/app">{t("Home")}</Link></div></main>
  </>);
}
