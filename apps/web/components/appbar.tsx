import Link from "next/link";
import { Icon } from "./icons";
import { ThemeToggle } from "./theme-toggle";
import { setLocale } from "@/app/app/actions";

export function AppBar({ title, back, locale, children }: { title: string; back?: string; locale: string; children?: React.ReactNode }) {
  return (
    <header className="appbar">
      {back && <Link className="back" href={back} aria-label="Back"><Icon name="back" className="ico-svg" /></Link>}
      <h1>{title}</h1>
      <div className="acts">
        {children}
        <ThemeToggle />
        <form action={setLocale}>
          <input type="hidden" name="locale" value={locale === "te" ? "en" : "te"} />
          <button className="pill" aria-label="Switch language">{locale === "te" ? "EN" : "తెలుగు"}</button>
        </form>
      </div>
    </header>
  );
}
