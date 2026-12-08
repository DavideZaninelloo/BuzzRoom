import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isValidAdminToken } from "./lib/adminToken";

export function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Check if path is protected
    const isAdminPath = pathname.startsWith("/admin");
    const isQuizApiPath = pathname.startsWith("/api/games") || pathname.startsWith("/api/rooms");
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

    // Quizzes and rooms contain the answers: host only, reads included.
    // Phones and the TV get what they need over Socket.io.
    if (isQuizApiPath && !isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
