import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";
import { NextResponse } from "next/server";

const supportedLocales = ["es", "en"] as const;
const defaultLocale = "es";

function stripLocale(pathname: string): { locale: string; path: string } {
  const [, firstSegment, ...rest] = pathname.split("/");
  const hasLocale = supportedLocales.includes(firstSegment as (typeof supportedLocales)[number]);

  if (!hasLocale) {
    return { locale: defaultLocale, path: pathname };
  }

  const path = rest.length > 0 ? `/${rest.join("/")}` : "/";
  return { locale: firstSegment, path };
}

export const proxy = NextAuth(authConfig).auth((req) => {
  const isLoggedIn = !!req.auth;
  const { nextUrl } = req;
  const localizedPath = stripLocale(nextUrl.pathname);

  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();

  const isPublicRoute =
    localizedPath.path === "/login" ||
    nextUrl.pathname.startsWith("/api/auth/") ||
    nextUrl.pathname === "/api/health" ||
    nextUrl.pathname === "/api/ready";

  let response: NextResponse;

  if (isPublicRoute) {
    response = NextResponse.next();
  } else if (isLoggedIn && nextUrl.pathname === "/") {
    response = NextResponse.redirect(new URL(`/${defaultLocale}`, nextUrl));
  } else if (!isLoggedIn) {
    response = NextResponse.redirect(new URL("/api/auth/signin", nextUrl));
  } else if (localizedPath.path.startsWith("/admin") && req.auth?.user?.role !== "internal") {
    response = NextResponse.rewrite(new URL(`/${localizedPath.locale}/403`, nextUrl));
  } else {
    response = NextResponse.next();
  }

  response.headers.set("x-request-id", requestId);
  return response;
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
