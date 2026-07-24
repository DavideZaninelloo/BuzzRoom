// Stateless signed admin token: "<timestamp>.<hmac>".
// Signed with ADMIN_PASSWORD, so it survives server restarts and cannot be
// forged without knowing the password (unlike the previous constant cookie
// value "true"). Pure Node module: usable from both Next API routes and the
// Socket.io server.
import { createHmac, timingSafeEqual } from "crypto";

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days, matches the cookie maxAge

function sign(timestamp: string): string | null {
    const secret = process.env.ADMIN_PASSWORD;
    if (!secret) return null;
    return createHmac("sha256", secret).update(`admin_session:${timestamp}`).digest("hex");
}

export function createAdminToken(): string | null {
    const ts = Date.now().toString();
    const sig = sign(ts);
    return sig ? `${ts}.${sig}` : null;
}

export function isValidAdminToken(token: string | undefined | null): boolean {
    if (!token) return false;
    const [ts, sig] = token.split(".");
    if (!ts || !sig) return false;

    const age = Date.now() - Number(ts);
    if (!Number.isFinite(age) || age < 0 || age > TOKEN_TTL_MS) return false;

    const expected = sign(ts);
    if (!expected) return false;

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expected);
    if (sigBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(sigBuf, expectedBuf);
}
