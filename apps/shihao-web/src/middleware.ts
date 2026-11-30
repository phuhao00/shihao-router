import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "shihao_session";

const AUTH_PAGES = new Set(["/login", "/signup", "/forgot-password", "/reset-password"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.SHIHAO_SESSION_SECRET;

  let hasValidSession = false;
  let emailVerified = false;
  if (token && secret) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
      hasValidSession = typeof payload.accountId === "string";
      emailVerified = payload.emailVerified === true;
    } catch {
      hasValidSession = false;
    }
  }

  if (AUTH_PAGES.has(pathname) && hasValidSession && emailVerified) {
    return NextResponse.redirect(new URL("/app", request.url));
  }

  if (pathname === "/verify-email") {
    return NextResponse.next();
  }

  if (!pathname.startsWith("/app")) {
    return NextResponse.next();
  }

  if (!hasValidSession) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (!emailVerified) {
    const verify = new URL("/verify-email", request.url);
    verify.searchParams.set("next", pathname);
    return NextResponse.redirect(verify);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"],
};
