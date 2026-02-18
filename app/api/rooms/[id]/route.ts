// API Route to update room state (for polling-based updates)
import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import type { Server as SocketServer } from "socket.io";
import { requireAdmin } from "@/lib/adminAuth";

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

        if (action === "UPDATE_SCORE") {
            const auth = requireAdmin(request);
            if (auth) return auth;
        }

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
                    if (playerId) {
                        const player = store.getPlayer(roomId, playerId);
                        if (player) {
                            player.teamId = team.id;
                        }
                    }
                    return NextResponse.json({ team, room: store.getRoom(roomId) });
                }
                break;

            case "UPDATE_SCORE":
                if (teamId && typeof body.points === "number") {
                    store.updateTeamScore(roomId, teamId, body.points);
                    // Notify everyone about the score update
                    const io = (globalThis as typeof globalThis & { io?: SocketServer }).io;
                    if (io) {
                        io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));
                    }
                }
                break;

            case "SUBMIT_ANSWER":
                if (playerId && typeof body.answer === "string") {
                    const player = store.getPlayer(roomId, playerId);
                    if (!player) {
                        return NextResponse.json({ error: "Player not found" }, { status: 404 });
                    }
                    if (room.answeredPlayers.includes(playerId)) {
                        return NextResponse.json({ room: store.getRoom(roomId) });
                    }

                    const game = store.getGame(room.gameId);
                    if (!game) {
                        return NextResponse.json({ error: "Game not found" }, { status: 404 });
                    }

                    const round = game.rounds[room.currentRoundIndex];
                    if (!round) {
                        return NextResponse.json({ error: "Round not found" }, { status: 404 });
                    }

                    if (round.type !== "MULTIPLE_CHOICE" && round.type !== "TRUE_FALSE") {
                        return NextResponse.json({ error: "Round does not accept direct answers" }, { status: 400 });
                    }

                    if (["LOBBY", "ROUND_END", "GAME_END", "SCORING"].includes(room.status)) {
                        return NextResponse.json({ error: "Round not accepting answers right now" }, { status: 400 });
                    }

                    if (room.answersOpenAt && Date.now() < room.answersOpenAt) {
                        return NextResponse.json({ error: "Answers not open yet" }, { status: 400 });
                    }

                    if (!round.correctAnswer) {
                        return NextResponse.json({ error: "Correct answer not configured" }, { status: 400 });
                    }

                    store.addAnsweredPlayer(roomId, playerId);

                    const isCorrect = round.correctAnswer === body.answer;
                    if (isCorrect) {
                        store.updateTeamScore(roomId, player.teamId, round.points);
                    } else if (round.penalty > 0) {
                        store.updateTeamScore(roomId, player.teamId, -round.penalty);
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
