// What each socket receives: the host sees the full round, everyone else the public view
import { Server, Socket } from "socket.io";
import { store } from "../store";
import { publicRoom, publicRound } from "../publicView";
import { Round, Room } from "../../types/game";

// Sockets of one game are split in two groups: the host (admin cookie) gets
// full round data, everyone else only gets the public view
const hostGroup = (roomId: string) => `${roomId}:host`;
const publicGroup = (roomId: string) => `${roomId}:public`;

function roomView(room: Room): Room {
    return publicRoom(room, store.getGame(room.gameId)?.rounds.length);
}

// Broadcast ROOM_STATE with server timestamp for clock sync
export function broadcastRoomState(io: Server, roomId: string, room: Room): void {
    io.to(roomId).emit("ROOM_STATE", roomView(room));
}

export function enterRoom(socket: Socket, roomId: string): void {
    socket.join(roomId);
    socket.join(socket.data.isAdmin ? hostGroup(roomId) : publicGroup(roomId));
}

// Room state plus, if a round is in progress, the round itself
export function sendSnapshot(socket: Socket, room: Room): void {
    socket.emit("ROOM_STATE", roomView(room));
    if (room.status === "LOBBY" || room.status === "GAME_END") return;
    const round = store.getGame(room.gameId)?.rounds[room.currentRoundIndex];
    if (!round) return;
    socket.emit("ROUND_START", {
        round: socket.data.isAdmin ? round : publicRound(round, room),
        roundIndex: room.currentRoundIndex,
        answersOpenAt: room.answersOpenAt,
    });
}

export function broadcastRound(io: Server, room: Room, round: Round, event: "ROUND_START" | "ROUND_UPDATED"): void {
    const payload = { roundIndex: room.currentRoundIndex, answersOpenAt: room.answersOpenAt };
    io.to(hostGroup(room.id)).emit(event, { ...payload, round });
    io.to(publicGroup(room.id)).emit(event, { ...payload, round: publicRound(round, room) });
}

// Clue rounds open the buzzer right away: players buzz as soon as they know
export function announceRoundState(io: Server, roomId: string, round: Round): void {
    const opened = round.type === "CLUE_REVEAL" ? store.openBuzzer(roomId) : undefined;
    if (opened) io.to(roomId).emit("BUZZ_OPEN", { lockedTeams: opened.buzzerState.lockedTeams });
    const room = opened ?? store.getRoom(roomId);
    if (room) broadcastRoomState(io, roomId, room);
}
