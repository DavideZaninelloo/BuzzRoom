import { NextRequest, NextResponse } from "next/server";
import { isValidAdminToken } from "./adminToken";

export function requireAdmin(request: NextRequest): NextResponse | null {
    const token = request.cookies.get("admin_session")?.value;
    if (!isValidAdminToken(token)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return null;
}
