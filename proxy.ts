import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isValidAdminToken } from "./lib/adminToken";

export function proxy(request: NextRequest) {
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

    const adminToken = request.cookies.get("admin_session")?.value;
    const isAdmin = isValidAdminToken(adminToken);

    // Protect Admin Routes
    if (isAdminPath) {
        if (!isAdmin) {
            const url = new URL("/admin/login", request.url);
            return NextResponse.redirect(url);
        }
    }

    // Protect API Write Operations (POST, PUT, DELETE)
    // Allow GET because Player/Screen views need to fetch game data
    if (isApiWritePath) {
        if (
            !isAdmin &&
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
