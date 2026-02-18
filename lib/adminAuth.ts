import { NextRequest, NextResponse } from "next/server";

export function requireAdmin(request: NextRequest): NextResponse | null {
    const session = request.cookies.get("admin_session")?.value;
    if (session !== "true") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return null;
}
