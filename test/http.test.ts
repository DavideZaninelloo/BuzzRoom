import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as login } from "../app/api/auth/login/route";
import { createAdminToken } from "../lib/adminToken";
import { proxy } from "../proxy";

beforeAll(() => {
    process.env.ADMIN_PASSWORD = "test-password";
    vi.spyOn(console, "error").mockImplementation(() => {});
});

const request = (path: string, init: { method?: string; admin?: boolean; body?: string } = {}) =>
    new NextRequest(`http://localhost:3000${path}`, {
        method: init.method ?? "GET",
        body: init.body,
        headers: init.admin ? { cookie: `admin_session=${createAdminToken()}` } : {},
    });

describe("quiz data is for the host only", () => {
    it.each(["/api/games", "/api/games/abc", "/api/rooms", "/api/rooms/ABC123"])(
        "refuses an anonymous GET %s",
        (path) => {
            expect(proxy(request(path)).status).toBe(401);
        }
    );

    it("lets the host through", () => {
        expect(proxy(request("/api/games", { admin: true })).status).toBe(200);
    });
});

describe("login", () => {
    const attempt = (password: string) =>
        login(request("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) }));

    it("stops password guessing after ten failures", async () => {
        for (let i = 0; i < 10; i++) expect((await attempt("nope")).status).toBe(401);
        expect((await attempt("nope")).status).toBe(429);
        expect((await attempt("test-password")).status).toBe(429);
    });
});
