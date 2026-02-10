import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Check if path is protected
    const isAdminPath = pathname.startsWith("/admin");
    const isApiWritePath = pathname.startsWith("/api/games") || pathname.startsWith("/api/rooms");
    const isLoginPath = pathname === "/admin/login";
    const isApiLoginPath = pathname === "/api/auth/login";

    // Allow static files, login page, and login API
    if (
        pathname.startsWith("/_next") ||
        pathname.startsWith("/static") ||
        isLoginPath ||
        isApiLoginPath
    ) {
        return NextResponse.next();
    }

    // Check for admin session cookie
    const hasSession = request.cookies.has("admin_session");

    // Protect Admin Routes
    if (isAdminPath) {
        if (!hasSession) {
            const url = new URL("/admin/login", request.url);
            return NextResponse.redirect(url);
        }
    }

    // Protect API Write Operations (POST, PUT, DELETE)
    // Allow GET because Player/Screen views need to fetch game data
    if (isApiWritePath) {
        if (
            !hasSession &&
            (request.method === "POST" || request.method === "PUT" || request.method === "DELETE")
        ) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        "/admin/:path*",
        "/api/games/:path*",
        "/api/rooms/:path*",
    ],
};
