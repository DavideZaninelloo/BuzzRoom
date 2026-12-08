// Socket.io entry point: authentication, then one module per group of events
import { Server, Socket } from "socket.io";
import { isValidAdminToken } from "../adminToken";
import { createContext } from "./context";
import { registerRoundHandlers } from "./roundHandlers";
import { registerScoringHandlers } from "./scoringHandlers";
import { registerTeamHandlers } from "./teamHandlers";

// Events only the Master may trigger — gated by the admin session cookie.
// Without this, any phone on the LAN could drive the whole game.
const ADMIN_EVENTS = new Set([
    "START_ROUND",
    "OPEN_BUZZER",
    "CLOSE_BUZZER",
    "MARK_CORRECT",
    "MARK_WRONG",
    "NEXT_ROUND",
    "REVEAL_ANSWER",
    "REVEAL_CLUE",
    "REVEAL_MEDIA",
]);

function getCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
    if (!cookieHeader) return undefined;
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
    return match ? decodeURIComponent(match[1]) : undefined;
}

export function initSocket(io: Server): void {
    // Tag each socket as admin/not based on its handshake cookie
    io.use((socket, next) => {
        const token = getCookieValue(socket.handshake.headers.cookie, "admin_session");
        socket.data.isAdmin = isValidAdminToken(token);
        next();
    });

    io.on("connection", (socket: Socket) => {
        console.log(`[Socket] Client connected: ${socket.id}${socket.data.isAdmin ? " (admin)" : ""}`);

        // Reject admin-only events from non-admin sockets, in one place,
        // before any admin handler runs
        socket.use((packet, next) => {
            const event = packet[0] as string;
            if (ADMIN_EVENTS.has(event) && !socket.data.isAdmin) {
                console.warn(`[Socket] Blocked unauthorized ${event} from ${socket.id}`);
                socket.emit("ERROR", { message: "Unauthorized" });
                return next(new Error("Unauthorized"));
            }
            next();
        });

        const context = createContext(io, socket);
        registerTeamHandlers(context);
        registerRoundHandlers(context);
        registerScoringHandlers(context);
    });
}
