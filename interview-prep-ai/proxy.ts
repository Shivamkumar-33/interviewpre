import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextRequest, NextResponse, type NextFetchEvent } from "next/server";

const authenticate = clerkMiddleware(async (session, request) => {
  const path = request.nextUrl.pathname;
  if (path === "/dashboard" || path.startsWith("/api/")) {
    const { userId } = await session();
    if (!userId) {
      if (path.startsWith("/api/")) return new Response(null, { status: 401 });
      return NextResponse.redirect(new URL("/login", process.env.APP_ORIGIN));
    }
  }
}, () => ({ authorizedParties: [new URL(process.env.APP_ORIGIN!).origin] }));

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!process.env.CLERK_SECRET_KEY || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.APP_ORIGIN) {
    return new Response("Account access is temporarily unavailable.", {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
  return authenticate(request, event);
}

export const config = {
  matcher: ["/login/:path*", "/register/:path*", "/dashboard/:path*", "/api/((?!webhooks/clerk$).*)", "/__clerk/:path*"],
};
