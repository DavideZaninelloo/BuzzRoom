import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
    try {
        const { password } = await request.json();
        const adminPassword = process.env.ADMIN_PASSWORD || "admin123";

        if (password === adminPassword) {
            const response = NextResponse.json({ success: true });

            // Set simple auth cookie
            // Using httpOnly for security, but no secure flag for localhost/HTTP support
            response.cookies.set("admin_session", "true", {
                httpOnly: true,
                path: "/",
                maxAge: 60 * 60 * 24 * 7, // 1 week
                sameSite: "lax",
            });

            return response;
        }

        return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    } catch (error) {
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
