import { NextResponse, type NextRequest } from "next/server";

/** Fast first gate only: no cookie → login. Every page and action still checks the session and permissions on the server. */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("sd_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ["/app/:path*"] };
