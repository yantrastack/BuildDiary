/** Roles are starting templates. The owner can then turn on "hide money" and "needs review" per person. Checked on the server. */
export const ROLES = {
  owner: "Owner",
  family: "Family",
  engineer: "Site engineer",
  mastri: "Builder / Mastri",
  mason: "Mason / worker",
  watchman: "Watchman",
  viewer: "Relative (viewer)",
} as const;
export type Role = keyof typeof ROLES;

export const PERMS = [
  "money", "money.write", "docs.view", "docs.upload", "review",
  "daily.view", "daily.write", "attendance.view", "attendance.mark",
  "issues.view", "issues.write", "purchases.view", "purchases.request", "purchases.approve", "purchases.receive",
  "permits.view", "quotes.view", "loan.view", "agent", "stages.edit", "settings",
] as const;
export type Perm = (typeof PERMS)[number];

const ALL = [...PERMS];
const MAP: Record<Role, readonly Perm[]> = {
  owner: ALL,
  family: ALL.filter((p) => p !== "settings"),
  engineer: ["docs.view", "docs.upload", "daily.view", "daily.write", "attendance.view", "attendance.mark", "issues.view", "issues.write",
    "purchases.view", "purchases.request", "purchases.receive", "permits.view", "quotes.view", "agent", "stages.edit"],
  mastri: ["docs.upload", "daily.view", "daily.write", "attendance.view", "attendance.mark", "issues.view", "issues.write", "purchases.view", "purchases.request", "agent"],
  mason: ["docs.upload", "daily.view", "issues.view", "issues.write"],
  watchman: ["docs.upload", "daily.view", "attendance.view", "attendance.mark", "issues.view", "issues.write", "purchases.view", "purchases.receive"],
  viewer: ["daily.view"],
};

/** Defaults for a new person of this role. */
export const ROLE_DEFAULTS: Record<Role, { hideMoney: boolean; needsReview: boolean }> = {
  owner: { hideMoney: false, needsReview: false },
  family: { hideMoney: false, needsReview: false },
  engineer: { hideMoney: true, needsReview: false },
  mastri: { hideMoney: true, needsReview: true },
  mason: { hideMoney: true, needsReview: true },
  watchman: { hideMoney: true, needsReview: true },
  viewer: { hideMoney: true, needsReview: true },
};

export type Who = { role: string; hideMoney: boolean };

export function can(user: Who | null | undefined, perm: Perm): boolean {
  if (!user) return false;
  const perms = MAP[user.role as Role] ?? [];
  if (user.hideMoney && perm.startsWith("money") || user.hideMoney && perm === "loan.view") return false;
  return perms.includes(perm);
}

export const isRole = (r: string): r is Role => r in ROLES;
