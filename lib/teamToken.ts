// Proof that a phone owns a team: a random secret saved with the team and sent
// only to that phone. publicView.ts never exposes it to anyone else.
import { randomBytes, timingSafeEqual } from "crypto";
import type { Team } from "../types/game";

export function createTeamToken(): string {
    return randomBytes(24).toString("hex");
}

export function isValidTeamToken(team: Team | undefined, token: string | undefined): boolean {
    if (!team?.token || !token) return false;
    const given = Buffer.from(token);
    const expected = Buffer.from(team.token);
    return given.length === expected.length && timingSafeEqual(given, expected);
}
