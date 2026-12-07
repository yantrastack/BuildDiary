import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { AppBar } from "@/components/appbar";
import { Icon, type IconName } from "@/components/icons";
import type { Perm } from "@/lib/permissions";

const CHOICES: { href: string; icon: IconName; label: string; hint?: string; perm: Perm }[] = [
  { href: "/app/add/bills", icon: "bill", label: "Bill or receipt", hint: "AI reads dealer, items and total", perm: "docs.upload" },
  { href: "/app/add/photos", icon: "camera", label: "Site photo", perm: "docs.upload" },
  { href: "/app/daily/new", icon: "daily", label: "Add today's update", perm: "daily.write" },
  { href: "/app/workers", icon: "users", label: "Attendance", perm: "attendance.mark" },
  { href: "/app/issues#new", icon: "alert", label: "Report a problem", perm: "issues.write" },
  { href: "/app/purchases#new", icon: "cart", label: "Request material", perm: "purchases.request" },
  { href: "/app/add/permits", icon: "permit", label: "Permission paper", hint: "AI reads number, dates and status", perm: "docs.upload" },
  { href: "/app/add/quotes", icon: "quote", label: "Builder quote", hint: "Handwritten is fine", perm: "docs.upload" },
  { href: "/app/add/plans", icon: "plan", label: "Plan or drawing", perm: "docs.upload" },
  { href: "/app/add/warranties", icon: "shield", label: "Other document", hint: "Warranty, design, loan paper…", perm: "docs.upload" },
];

export default async function Add({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { t, can, locale } = await ctx();
  const { sent } = await searchParams;
  return (<>
    <AppBar title={t("What are you adding?")} locale={locale} />
    <main className="stack">
      {sent && <div className="okmsg" role="status">Sent for review. The family will check it. / సమీక్షకు పంపబడింది.</div>}
      <div className="choices">
        {CHOICES.filter((c) => can(c.perm)).map((c) => (
          <Link key={c.href} href={c.href} className="choice"><span className="ico"><Icon name={c.icon} /></span><span><b>{t(c.label)}</b>{c.hint && <small>{t(c.hint)}</small>}</span></Link>
        ))}
      </div>
    </main>
  </>);
}
