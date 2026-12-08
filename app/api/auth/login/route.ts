import { NextRequest, NextResponse } from "next/server";
import { createAdminToken } from "@/lib/adminToken";

// Slows down password guessing from another device on the Wi-Fi
const MAX_FAILURES = 10;
const LOCK_MS = 60_000;
let failures = 0;
let windowStart = 0;

export async function POST(request: NextRequest) {
    try {
        if (Date.now() - windowStart > LOCK_MS) failures = 0;
        if (failures >= MAX_FAILURES) {
            return NextResponse.json({ error: "Too many attempts. Wait a minute." }, { status: 429 });
        }

        const { password } = await request.json();
        const adminPassword = process.env.ADMIN_PASSWORD;

        if (!adminPassword) {
            return NextResponse.json(
                { error: "Admin password not configured" },
                { status: 500 }
            );
        }

        if (password === adminPassword) {
            const token = createAdminToken();
            if (!token) {
                return NextResponse.json({ error: "Internal error" }, { status: 500 });
            }

            const response = NextResponse.json({ success: true });

            // Signed session token (see lib/adminToken.ts).
            // httpOnly for security; no secure flag so it works over plain HTTP on LAN
            response.cookies.set("admin_session", token, {
                httpOnly: true,
                path: "/",
                maxAge: 60 * 60 * 24 * 7, // 1 week
                sameSite: "lax",
            });

            return response;
        }

        if (failures === 0) windowStart = Date.now();
        failures += 1;
        return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    } catch (error) {
        console.error("Login error:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
