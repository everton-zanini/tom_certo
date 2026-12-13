import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/login"]);

export default auth((req) => {
  const { pathname } = req.nextUrl;

  if (!req.auth && !PUBLIC_PATHS.has(pathname)) {
    const login = new URL("/login", req.url);
    // Volta para onde a pessoa ia (ex.: QR do metrônomo) depois de entrar.
    if (pathname !== "/") login.searchParams.set("callbackUrl", pathname + req.nextUrl.search);
    return NextResponse.redirect(login);
  }

  if (pathname.startsWith("/admin") && req.auth?.user?.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }
});

export const config = {
  matcher: [
    "/((?!api/auth|api/version|api/metronomo|api/repertorio|_next/static|_next/image|favicon.ico|manifest\\.webmanifest|sw\\.js|offline|.*\\.png$).*)",
  ],
};
