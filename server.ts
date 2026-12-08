// Custom server with Socket.io
import { createServer } from "http";
import next from "next";
import { Server } from "socket.io";
import { initSocket } from "./lib/socket";
import { initStorage, getGames, flushPendingSaves } from "./lib/storage";
import { store } from "./lib/store";
import { getLocalIP } from "./lib/network";
import { createSessionPassword } from "./lib/sessionPassword";

// `--prod` instead of an env var, so the same npm script works on Windows too
const dev = !process.argv.includes("--prod") && process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// A single bad packet or failed async write must not kill the whole game night:
// log and keep serving instead of crashing silently mid-game.
process.on("unhandledRejection", (reason) => {
    console.error("[Server] Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (error) => {
    console.error("[Server] Uncaught exception:", error);
});

app.prepare().then(async () => {
    // No password configured: make one for this session, so a fresh clone just works
    // (Next has loaded .env.local by this point)
    let sessionPassword: string | null = null;
    if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === "change-me") {
        sessionPassword = createSessionPassword();
        process.env.ADMIN_PASSWORD = sessionPassword;
    }

    // Initialize JSON storage
    await initStorage();

    // Load games into memory store
    const games = await getGames();
    store.setGames(games);
    console.log(`[Server] Loaded ${games.length} games from storage`);

    // Load rooms into memory store
    await store.loadRoomsFromStorage();

    const httpServer = createServer((req, res) => {
        handle(req, res);
    });

    // Handle server-level errors (e.g. port already in use) with a clear message
    httpServer.on("error", (error: NodeJS.ErrnoException) => {
        if (error.code === "EADDRINUSE") {
            console.error(
                `[Server] ❌ Cannot start: port ${port} is already in use.\n` +
                    "Hint: Hai probabilmente già un 'npm run dev' attivo su un altro terminale.\n" +
                    "Chiudi il processo esistente oppure avvia con un'altra porta, ad esempio:\n" +
                    "  PORT=3001 npm run dev\n"
            );
        } else {
            console.error("[Server] HTTP server error:", error);
        }
        process.exit(1);
    });

    // No CORS: every page that talks to this server is served by it
    const io = new Server(httpServer);

    // Initialize socket handlers
    initSocket(io);

    // Make io accessible to API routes
    (global as unknown as { io: Server }).io = io;

    httpServer.listen(port, () => {
        const localIP = getLocalIP();
        const passwordHint = sessionPassword
            ? `Password Master per questa sessione: ${sessionPassword}`
            : "Password Master: quella di ADMIN_PASSWORD in .env.local";
        console.log(`
╔══════════════════════════════════════════════════════════╗
║            🎮 BuzzRoom — Realtime Quiz Server 🎮         ║
╠══════════════════════════════════════════════════════════╣
║                                                          ║
║  Local:    http://localhost:${port}                        ║
║  Network:  http://${localIP}:${port}
║                                                          ║
║  Admin:    http://${localIP}:${port}/admin
║  Player:   Scan QR from Admin Dashboard                  ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
  🔑 ${passwordHint}
    `);
    });

    // Graceful shutdown handlers
    const shutdown = async (signal: string) => {
        console.log(`\n[Server] Received ${signal}, shutting down gracefully...`);

        try {
            // Flush pending saves before exit
            await flushPendingSaves();
            console.log("[Server] ✓ Pending saves flushed");
        } catch (error) {
            console.error("[Server] Error flushing saves:", error);
        }

        // Close HTTP server
        httpServer.close(() => {
            console.log("[Server] ✓ HTTP server closed");
            process.exit(0);
        });

        // Force exit after 10 seconds if graceful shutdown fails
        setTimeout(() => {
            console.error("[Server] Forced shutdown after timeout");
            process.exit(1);
        }, 10000);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}).catch((error) => {
    console.error("[Server] ❌ Failed to start:", error);
    console.error("Hint: se l'errore riguarda la cache ('Loading persistence directory failed'), cancella la cartella .next e riavvia.");
    process.exit(1);
});
