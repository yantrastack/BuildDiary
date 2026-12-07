"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

type Item = { href: string; label: string; icon: IconName };
type Props = { phone: Item[]; groups: { name: string; items: Item[] }[]; addLabel: string; brand: string; sub: string };

/** Phone: 5 bottom tabs with a yellow Add. Desktop (≥1024px): the same bar becomes a sidebar listing every allowed screen. */
export function Nav({ phone, groups, addLabel, brand, sub }: Props) {
  const path = usePathname();
  const current = (href: string) => (href === "/app" ? path === "/app" : path === href || path.startsWith(href + "/")) ? "page" : undefined;
  const [a, b, c, d] = phone;
  const tab = (i: Item, cls = "tab ph") => (
    <Link key={i.href + cls} href={i.href} className={cls} aria-current={current(i.href)}><Icon name={i.icon} />{i.label}</Link>
  );
  return (
    <nav className="tabbar" aria-label="Main">
      <div className="side-brand">{brand}<small>{sub}</small></div>
      {tab(a, "tab")}
      {tab(b)}
      <Link href="/app/add" className="tab add" aria-label={addLabel}><span><Icon name="plus" /></span><em>{addLabel}</em></Link>
      {tab(c)}
      {tab(d, "tab ph")}
      {groups.map((g) => [
        <div key={g.name} className="nav-h">{g.name}</div>,
        ...g.items.map((i) => tab(i, "tab dk")),
      ])}
      <Link href="/app/more" className="tab dk" aria-current={current("/app/more")}><Icon name="more" />{d.href === "/app/more" ? d.label : "More"}</Link>
    </nav>
  );
}
