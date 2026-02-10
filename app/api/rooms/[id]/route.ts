// API Route to update room state (for polling-based updates)
import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";

// POST - Perform room action (for polling mode)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: rawRoomId } = await params;
        const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase
        const body = await request.json();
        const { action, playerId, teamId, playerName, teamName, color } = body;

        const room = store.getRoom(roomId);
        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        switch (action) {
            case "BUZZ":
                if (room.buzzerState.isOpen && playerId) {
                    const player = store.getPlayer(roomId, playerId);
                    if (player && !room.buzzerState.lockedTeams.includes(player.teamId)) {
                        store.setBuzzWinner(roomId, playerId, player.teamId);
                    }
                }
                break;

            case "JOIN_ROOM":
                if (playerName) {
                    const player = {
                        id: crypto.randomUUID(),
                        socketId: "",
                        name: playerName,
                        teamId: "",
                        isConnected: true,
                    };
                    store.addPlayer(roomId, player);
                    return NextResponse.json({ player, room: store.getRoom(roomId) });
                }
                break;

            case "JOIN_TEAM":
                if (playerId && teamId) {
                    const player = store.getPlayer(roomId, playerId);
                    if (player) {
                        player.teamId = teamId;
                    }
                }
                break;

            case "CREATE_TEAM":
                if (teamName && color) {
                    const team = {
                        id: crypto.randomUUID(),
                        name: teamName,
                        color,
                        score: 0,
                    };
                    store.addTeam(roomId, team);
                    return NextResponse.json({ team, room: store.getRoom(roomId) });
                }
                break;

            case "UPDATE_SCORE":
                if (teamId && typeof body.points === "number") {
                    store.updateTeamScore(roomId, teamId, body.points);
                    // Notify everyone about the score update
                    const io = (global as any).io;
                    if (io) {
                        io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));
                    }
                }
                break;

            default:
                return NextResponse.json({ error: "Unknown action" }, { status: 400 });
        }

        return NextResponse.json({ room: store.getRoom(roomId) });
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
        const { id: rawId } = await params;
        const id = rawId.toUpperCase(); // Normalize to uppercase
        const room = store.getRoom(id);

        if (!room) {
            return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }

        return NextResponse.json(room);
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
