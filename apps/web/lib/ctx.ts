import { requireUser } from "./auth";
import { can as canDo, type Perm } from "./permissions";
import { tr } from "./i18n";

/** Everything a private page needs: the person, their language, and a permission check. */
export async function ctx(perm?: Perm) {
  const user = await requireUser(perm);
  return { user, locale: user.locale, t: tr(user.locale), can: (p: Perm) => canDo(user, p) };
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const opt = (fd: FormData, k: string) => str(fd, k) || null;
