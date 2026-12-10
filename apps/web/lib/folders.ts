import type { IconName } from "@/components/icons";
import { can, type Perm, type Who } from "./permissions";

/** Document folders. `read` = which AI reader fills in the database from the upload. */
export const FOLDERS = [
  { id: "permits", label: "Permissions", icon: "permit", hint: "Approvals & status", read: "permit", key: true },
  { id: "bills", label: "Bills", icon: "bill", hint: "AI reads amounts", read: "bill", key: true, perm: "money" },
  { id: "quotes", label: "Quotes", icon: "quote", hint: "Builder & mastri quotes", read: "quote" },
  { id: "plans", label: "Plans & drawings", icon: "plan" },
  { id: "designs", label: "Designs", icon: "design" },
  { id: "loan", label: "Loan papers", icon: "loan", perm: "loan.view" },
  { id: "photos", label: "Site photos", icon: "photo" },
  { id: "warranties", label: "Warranties", icon: "shield" },
] as const satisfies readonly { id: string; label: string; icon: IconName; hint?: string; read?: "bill" | "permit" | "quote"; key?: boolean; perm?: Perm }[];

export type FolderId = (typeof FOLDERS)[number]["id"];
export const folder = (id: string) => FOLDERS.find((f) => f.id === id);
export const folderPerm = (id: string): Perm | undefined => (folder(id) as { perm?: Perm } | undefined)?.perm;
/** Bills need money, loan papers need loan.view; other folders are open to anyone who can see docs. */
export const canSeeFolder = (user: Who, id: string) => { const p = folderPerm(id); return !p || can(user, p); };
export const readerFor = (id: string) => (folder(id) as { read?: "bill" | "permit" | "quote" } | undefined)?.read;
