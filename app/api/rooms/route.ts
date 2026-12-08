// API Route for Room creation
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { publicRoom } from "@/lib/publicView";
import { store } from "@/lib/store";
import * as storage from "@/lib/storage";
import QRCode from "qrcode";
import { requireAdmin } from "@/lib/adminAuth";

// Helper to get the base URL from request
function getBaseUrl(request: NextRequest): string {
    // Get the host from request headers
    const host = request.headers.get("host") || "localhost:3000";

    // Determine protocol
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const protocol = forwardedProto || "http"; // LAN game: plain HTTP unless a proxy says otherwise

    return `${protocol}://${host}`;
}

// POST - Create a new room for a game
export async function POST(request: NextRequest) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const body = await request.json();
        const { gameId } = body;

        if (!gameId) {
            return NextResponse.json({ error: "Game ID is required" }, { status: 400 });
        }

        // Verify game exists
        const game = await storage.getGame(gameId);
        if (!game) {
            return NextResponse.json({ error: "Game not found" }, { status: 404 });
        }

        // Generate room ID (short, easy to type) with collision check
        let roomId = "";
        let attempts = 0;
        do {
            roomId = randomUUID().substring(0, 6).toUpperCase();
            attempts += 1;
        } while (store.getRoom(roomId) && attempts < 10);

        if (store.getRoom(roomId)) {
            return NextResponse.json({ error: "Failed to generate unique room ID" }, { status: 500 });
        }

        console.log(`[API] Creating room with ID: ${roomId} for game: ${gameId}`);

        // Create room in memory store
        const room = store.createRoom(roomId, gameId);

        console.log(`[API] Room created successfully:`, room.id);

        // Generate QR code using the actual request URL
        const baseUrl = getBaseUrl(request);
        const joinUrl = `${baseUrl}/play/${roomId}`;

        const qrCode = await QRCode.toDataURL(joinUrl, {
            width: 300,
            margin: 2,
            color: {
                dark: "#000000",
                light: "#ffffff",
            },
        });

        return NextResponse.json({
            room,
            joinUrl,
            qrCode,
        }, { status: 201 });
    } catch (error) {
        console.error("Error creating room:", error);
        return NextResponse.json({ error: "Failed to create room" }, { status: 500 });
    }
}

// GET - Get all active rooms
export async function GET(request: NextRequest) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const rooms = store.getAllRooms().map((room) => publicRoom(room));
        return NextResponse.json(rooms);
    } catch (error) {
        console.error("Error fetching rooms:", error);
        return NextResponse.json({ error: "Failed to fetch rooms" }, { status: 500 });
    }
}
