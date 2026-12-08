import { describe, expect, it } from "vitest";
import { contrastRatio, inkFor, TEAM_COLORS } from "../lib/teamColors";

describe("team colours", () => {
    it("keeps text readable on every colour a team can pick", () => {
        for (const color of TEAM_COLORS) {
            expect(contrastRatio(color, inkFor(color)), color).toBeGreaterThanOrEqual(4.5);
        }
    });

    it("uses light text on dark colours saved by older games", () => {
        expect(contrastRatio("#1e1b4b", inkFor("#1e1b4b"))).toBeGreaterThanOrEqual(4.5);
    });
});
