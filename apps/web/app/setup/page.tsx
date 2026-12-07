import { redirect } from "next/navigation";
import { db, users, count } from "@site/db";
import { hashPassword, createSession, normalisePhone } from "@/lib/auth";
import { Submit } from "@/components/submit";

const noUsers = async () => ((await db.select({ n: count() }).from(users).get())?.n ?? 0) === 0;

async function createOwner(formData: FormData) {
  "use server";
  if (!(await noUsers())) redirect("/login"); // setup works exactly once
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;
  const phone = normalisePhone(String(formData.get("phone") ?? ""));
  const pw = String(formData.get("password") ?? "");
  if (!name || (!email && !phone)) redirect("/setup?error=" + encodeURIComponent("Add your name and a phone or email."));
  if (pw.length < 8) redirect("/setup?error=" + encodeURIComponent("Use a password of at least 8 characters."));
  const [u] = await db.insert(users).values({ name, email, phone, passwordHash: await hashPassword(pw), role: "owner" }).returning();
  await createSession(u.id);
  redirect("/app");
}

export default async function Setup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!(await noUsers())) redirect("/login");
  const { error } = await searchParams;
  return (
    <div className="brand-login">
      <form action={createOwner} className="box form">
        <div><h1>Set up Site Diary</h1><p className="lead">Create the owner account. You can add family, engineer and site workers after this.</p></div>
        {error && <div className="err" role="alert">{error}</div>}
        <div><label htmlFor="name">Your name</label><input id="name" name="name" required autoComplete="name" /></div>
        <div><label htmlFor="phone">Phone</label><input id="phone" name="phone" inputMode="tel" autoComplete="tel" /></div>
        <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" /></div>
        <div><label htmlFor="pw">Password</label><input id="pw" name="password" type="password" minLength={8} required autoComplete="new-password" /></div>
        <Submit pending="Creating…">Create owner account</Submit>
      </form>
    </div>
  );
}
