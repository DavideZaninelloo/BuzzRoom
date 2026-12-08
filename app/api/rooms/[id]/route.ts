// Host-only room operations (the game itself runs over Socket.io)
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/store";
import { publicRoom } from "@/lib/publicView";
import type { Server as SocketServer } from "socket.io";
import { requireAdmin } from "@/lib/adminAuth";

const scoreCorrection = z.object({
    action: z.literal("UPDATE_SCORE"),
    teamId: z.string().min(1).max(64),
    points: z.number().int().min(-1000).max(1000),
});

// POST - Manual score correction by the host
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const { id: rawRoomId } = await params;
        const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase
        const body = scoreCorrection.safeParse(await request.json());
        if (!body.success) {
            return NextResponse.json({ error: "Invalid request" }, { status: 400 });
        }

        const room = store.getRoom(roomId);
        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        store.updateTeamScore(roomId, body.data.teamId, body.data.points);

        const updated = publicRoom(room, store.getGame(room.gameId)?.rounds.length);
        const io = (globalThis as typeof globalThis & { io?: SocketServer }).io;
        io?.to(roomId).emit("ROOM_STATE", updated);

        return NextResponse.json({ room: updated });
    } catch (error) {
        console.error("Error processing room action:", error);
        return NextResponse.json({ error: "Failed to process action" }, { status: 500 });
    }
}

// GET - Get single room (existing)
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const { id: rawId } = await params;
        const id = rawId.toUpperCase(); // Normalize to uppercase
        const room = store.getRoom(id);

        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        return NextResponse.json(publicRoom(room, store.getGame(room.gameId)?.rounds.length));
    } catch (error) {
        console.error("Error fetching room:", error);
        return NextResponse.json({ error: "Failed to fetch room" }, { status: 500 });
    }
}

// DELETE - Delete room
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const { id: rawId } = await params;
        const id = rawId.toUpperCase(); // Normalize to uppercase
        const deleted = store.deleteRoom(id);

        if (!deleted) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting room:", error);
        return NextResponse.json({ error: "Failed to delete room" }, { status: 500 });
    }
}
