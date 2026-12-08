// Real Socket.io server + real clients on an ephemeral port.
// Only persistence is mocked (see each test file), so nothing is written to data/.
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "socket.io";
import { io as connect, type Socket } from "socket.io-client";
import { createAdminToken } from "../lib/adminToken";
import { initSocket } from "../lib/socket";
import { store } from "../lib/store";
import type { Game, Round, Team } from "../types/game";

type Packet = { event: string; data: unknown };

export interface Client {
    socket: Socket;
    packets: Packet[];
    send(event: string, payload: Record<string, unknown>): Promise<void>;
    last<T>(event: string): T | undefined;
}

const base = { points: 10, penalty: 5, allowRetry: true };

export const rounds: Round[] = [
    { ...base, id: "mc", type: "MULTIPLE_CHOICE", question: "Prima capitale?", options: ["Roma", "Torino"], correctAnswer: "Torino" },
    { ...base, id: "list", type: "LIST_GUESSING", question: "Pizze?", listAnswers: ["Margherita", "Diavola"] },
    { ...base, id: "clue", type: "CLUE_REVEAL", question: "Chi e'?", correctAnswer: "Leonardo", clues: ["Toscana", "Gioconda"] },
    { ...base, id: "buzz", type: "BUZZER", question: "Canta!" },
];

export async function startServer() {
    const game: Game = { id: "g1", name: "Test", createdAt: new Date().toISOString(), rounds };
    store.setGames([game]);

    const http: HttpServer = createServer();
    const io = new Server(http);
    initSocket(io);
    await new Promise<void>((resolve) => http.listen(0, resolve));
    const url = `http://localhost:${(http.address() as AddressInfo).port}`;
    const clients: Client[] = [];
    let roomCount = 0;

    // Waits for the server to process everything this client sent
    const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 60));

    return {
        createRoom(): string {
            const id = `R${Date.now().toString(36)}${roomCount++}`.toUpperCase().slice(-6);
            store.createRoom(id, game.id);
            return id;
        },
        async client({ admin = false } = {}): Promise<Client> {
            const socket = connect(url, {
                transports: ["websocket"],
                extraHeaders: admin ? { cookie: `admin_session=${createAdminToken()}` } : {},
            });
            const packets: Packet[] = [];
            socket.onAny((event: string, data: unknown) => packets.push({ event, data }));
            await new Promise<void>((resolve, reject) => {
                socket.once("connect", () => resolve());
                socket.once("connect_error", reject);
            });
            const client: Client = {
                socket,
                packets,
                async send(event, payload) {
                    socket.emit(event, payload);
                    await settle();
                },
                last<T>(event: string) {
                    return packets.filter((p) => p.event === event).at(-1)?.data as T | undefined;
                },
            };
            clients.push(client);
            return client;
        },
        settle,
        async close() {
            clients.forEach((c) => c.socket.disconnect());
            await new Promise<void>((resolve) => io.close(() => resolve()));
        },
    };
}

export async function createTeam(client: Client, roomId: string, teamName: string) {
    await client.send("JOIN_ROOM", { roomId });
    await client.send("CREATE_TEAM", { roomId, teamName, color: "#ef4444" });
    return client.last<{ team: Team; token: string }>("MY_TEAM")!;
}
