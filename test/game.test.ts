import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../lib/storage", () => ({
    saveRoom: vi.fn(),
    loadRooms: vi.fn(async () => [
        {
            id: "SAVED1", gameId: "g1", status: "LOBBY", currentRoundIndex: 0,
            teams: [{ id: "t1", name: "Rossi", color: "#ef4444", score: 7, socketId: "old", isConnected: true }],
            buzzerState: { isOpen: false, lockedTeams: [] },
            revealedAnswers: [], answeredTeams: [], revealedClues: [], lastActivity: "",
        },
    ]),
    deleteStoredRoom: vi.fn(),
}));

import { store } from "../lib/store";
import type { Room, Round } from "../types/game";
import { createTeam, startServer } from "./harness";

let server: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
    process.env.ADMIN_PASSWORD = "test-password";
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    server = await startServer();
});
afterAll(() => server.close());

// A room with the host connected and `index` as current round, not started yet
async function table(index = 0) {
    const roomId = server.createRoom();
    store.updateRoom(roomId, { currentRoundIndex: index });
    const host = await server.client({ admin: true });
    await host.send("JOIN_AS_OBSERVER", { roomId });
    return { roomId, host };
}

describe("answers stay hidden from players", () => {
    it("does not send the correct answer to a phone or to the TV", async () => {
        const { roomId, host } = await table(0);
        const phone = await server.client();
        const tv = await server.client();
        await phone.send("JOIN_ROOM", { roomId });
        await tv.send("JOIN_AS_OBSERVER", { roomId });
        await host.send("START_ROUND", { roomId });

        for (const device of [phone, tv]) {
            const { round } = device.last<{ round: Round }>("ROUND_START")!;
            expect(round.question).toBe("Prima capitale?");
            expect(round).not.toHaveProperty("correctAnswer");
        }
        expect(host.last<{ round: Round }>("ROUND_START")!.round.correctAnswer).toBe("Torino");
    });

    it("sends list answers only once revealed", async () => {
        const { roomId, host } = await table(1);
        const phone = await server.client();
        const { team } = await createTeam(phone, roomId, "Rossi");
        await host.send("START_ROUND", { roomId });
        expect(phone.last<{ round: Round }>("ROUND_START")!.round.listAnswers).toEqual(["", ""]);

        await host.send("REVEAL_ANSWER", { roomId, answerIndex: 1, teamId: team.id });
        expect(phone.last<{ round: Round }>("ROUND_UPDATED")!.round.listAnswers).toEqual(["", "Diavola"]);
    });

    it("sends clues only once revealed, never the hidden solution", async () => {
        const { roomId, host } = await table(2);
        const tv = await server.client();
        await tv.send("JOIN_AS_OBSERVER", { roomId });
        await host.send("START_ROUND", { roomId });
        const started = tv.last<{ round: Round }>("ROUND_START")!.round;
        expect(started.clues).toEqual(["", ""]);
        expect(started.question).toBe("");
        expect(started).not.toHaveProperty("correctAnswer");

        await host.send("REVEAL_CLUE", { roomId, clueIndex: 0 });
        expect(tv.last<{ round: Round }>("ROUND_UPDATED")!.round.clues).toEqual(["Toscana", ""]);
    });
});

describe("a team belongs to one phone", () => {
    it("never broadcasts the team token or socket id", async () => {
        const { roomId } = await table();
        const phone = await server.client();
        const other = await server.client();
        await other.send("JOIN_ROOM", { roomId });
        const mine = await createTeam(phone, roomId, "Rossi");

        expect(mine.token).toEqual(expect.any(String));
        const seen = JSON.stringify(other.packets);
        expect(seen).not.toContain(mine.token);
        expect(seen).not.toContain(phone.socket.id);
    });

    it("refuses RECONNECT without the team token", async () => {
        const { roomId } = await table();
        const phone = await server.client();
        const intruder = await server.client();
        const { team } = await createTeam(phone, roomId, "Rossi");

        await intruder.send("RECONNECT", { roomId, teamId: team.id });
        await intruder.send("RECONNECT", { roomId, teamId: team.id, token: "wrong" });

        expect(intruder.last("RECONNECT_FAILED")).toBeDefined();
        expect(store.getTeam(roomId, team.id)!.socketId).toBe(phone.socket.id);
        // still gets the room, so it can pick or create a team
        expect(intruder.last<Room>("ROOM_STATE")!.teams).toHaveLength(1);
    });

    it("lets the same phone reconnect with its token", async () => {
        const { roomId } = await table();
        const phone = await server.client();
        const { team, token } = await createTeam(phone, roomId, "Rossi");
        const reloaded = await server.client();

        await reloaded.send("RECONNECT", { roomId, teamId: team.id, token });

        expect(store.getTeam(roomId, team.id)!.socketId).toBe(reloaded.socket.id);
    });

    it("hands a team to another phone only if its phone is gone", async () => {
        const { roomId } = await table();
        const phone = await server.client();
        const second = await server.client();
        const { team } = await createTeam(phone, roomId, "Rossi");
        await second.send("JOIN_ROOM", { roomId });

        await second.send("JOIN_TEAM", { roomId, teamId: team.id });
        expect(second.last("JOIN_REJECTED")).toBeDefined();
        expect(store.getTeam(roomId, team.id)!.socketId).toBe(phone.socket.id);

        phone.socket.disconnect();
        await server.settle();
        await second.send("JOIN_TEAM", { roomId, teamId: team.id });
        expect(second.last<{ token: string }>("MY_TEAM")!.token).toEqual(expect.any(String));
    });

    it("ignores a buzz sent in another team's name", async () => {
        const { roomId, host } = await table(3);
        const phone = await server.client();
        const intruder = await server.client();
        const { team } = await createTeam(phone, roomId, "Rossi");
        await intruder.send("JOIN_ROOM", { roomId });
        await host.send("START_ROUND", { roomId });
        await host.send("OPEN_BUZZER", { roomId });

        await intruder.send("BUZZ", { roomId, teamId: team.id });

        expect(store.getRoom(roomId)!.buzzerState.winnerTeamId).toBeUndefined();
    });

    it("gives one phone one team", async () => {
        const { roomId } = await table();
        const phone = await server.client();
        await createTeam(phone, roomId, "Rossi");

        await phone.send("CREATE_TEAM", { roomId, teamName: "Verdi", color: "#22c55e" });

        expect(store.getRoom(roomId)!.teams).toHaveLength(1);
    });
});

describe("after a server restart", () => {
    it("keeps the team for its phone even if the host password changed", async () => {
        const { roomId } = await table();
        const phone = await server.client();
        const { team, token } = await createTeam(phone, roomId, "Rossi");
        phone.socket.disconnect();
        process.env.ADMIN_PASSWORD = "another-password";
        const back = await server.client();

        await back.send("RECONNECT", { roomId, teamId: team.id, token });
        process.env.ADMIN_PASSWORD = "test-password";

        expect(back.last("RECONNECT_FAILED")).toBeUndefined();
        expect(store.getTeam(roomId, team.id)!.socketId).toBe(back.socket.id);
    });

    it("loads saved teams as disconnected", async () => {
        await store.loadRoomsFromStorage();

        expect(store.getTeam("SAVED1", "t1")).toMatchObject({ score: 7, isConnected: false });
    });
});

describe("bad input is rejected", () => {
    it.each([
        ["a 5000 character name", { teamName: "x".repeat(5000), color: "#ef4444" }],
        ["an empty name", { teamName: "   ", color: "#ef4444" }],
        ["a numeric colour", { teamName: "Rossi", color: 7 }],
        ["a CSS payload as colour", { teamName: "Rossi", color: "url(http://x)" }],
    ])("refuses %s", async (_label, fields) => {
        const { roomId } = await table();
        const phone = await server.client();
        await phone.send("JOIN_ROOM", { roomId });

        await phone.send("CREATE_TEAM", { roomId, ...fields });

        expect(store.getRoom(roomId)!.teams).toHaveLength(0);
        expect(phone.last("JOIN_REJECTED")).toBeDefined();
    });
});

describe("game flow", () => {
    it("ends a game that has no teams", async () => {
        const { roomId, host } = await table(3);
        vi.spyOn(console, "error").mockImplementation(() => {});

        await host.send("NEXT_ROUND", { roomId });

        expect(host.last("GAME_END")).toBeDefined();
        expect(store.getRoom(roomId)!.status).toBe("GAME_END");
    });

    it("gives the buzzer to the first team and scores it", async () => {
        const { roomId, host } = await table(3);
        const a = await server.client();
        const b = await server.client();
        const first = await createTeam(a, roomId, "Rossi");
        const second = await createTeam(b, roomId, "Blu");
        await host.send("START_ROUND", { roomId });
        await host.send("OPEN_BUZZER", { roomId });

        await a.send("BUZZ", { roomId, teamId: first.team.id });
        await b.send("BUZZ", { roomId, teamId: second.team.id });
        await host.send("MARK_CORRECT", { roomId });

        expect(store.getTeam(roomId, first.team.id)!.score).toBe(10);
        expect(store.getTeam(roomId, second.team.id)!.score).toBe(0);
    });

    it("opens the buzzer on a clue round reached with NEXT_ROUND", async () => {
        const { roomId, host } = await table(1);

        await host.send("NEXT_ROUND", { roomId });

        expect(store.getRoom(roomId)!.buzzerState.isOpen).toBe(true);
        expect(store.getRoom(roomId)!.status).toBe("BUZZ_OPEN");
    });

    it("does not let a phone drive the game", async () => {
        const { roomId } = await table(3);
        const phone = await server.client();
        await phone.send("JOIN_ROOM", { roomId });

        await phone.send("START_ROUND", { roomId });

        expect(store.getRoom(roomId)!.status).toBe("LOBBY");
    });
});
