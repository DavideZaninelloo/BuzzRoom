// Phones and screens: joining a room, owning a team, buzzing
import { randomUUID } from "crypto";
import { Server } from "socket.io";
import { store } from "../store";
import { publicTeam } from "../publicView";
import { MAX_TEAM_NAME, MAX_TEAMS, schemas } from "../schemas";
import { createTeamToken, isValidTeamToken } from "../teamToken";
import { Team } from "../../types/game";
import { broadcastRoomState, enterRoom, sendSnapshot } from "./broadcast";
import type { SocketContext } from "./context";

// A team is taken while the phone that holds it is still connected
function isHeldByAnotherPhone(io: Server, team: Team, socketId: string): boolean {
    return !!team.socketId && team.socketId !== socketId && io.sockets.sockets.has(team.socketId);
}

export function registerTeamHandlers({ io, socket, on }: SocketContext): void {
    const reject = (message: string) => socket.emit("JOIN_REJECTED", { message });

    // Client joins a room (no player entity, only teams)
    on("JOIN_ROOM", schemas.room, ({ roomId }) => {
        const room = store.getRoom(roomId);
        if (!room) {
            socket.emit("ERROR", { message: "Room not found" });
            return;
        }
        enterRoom(socket, roomId);
        sendSnapshot(socket, room);
        console.log(`[Socket] Client joined room ${roomId}`);
    });

    // Client creates a team (one phone == one team)
    on("CREATE_TEAM", schemas.createTeam, ({ roomId, teamName, color }) => {
        const room = store.getRoom(roomId);
        if (!room) {
            socket.emit("ERROR", { message: "Room not found" });
            return;
        }
        if (store.getTeamBySocketId(roomId, socket.id)) {
            reject("Questo telefono ha già una squadra");
            return;
        }
        if (room.teams.length >= MAX_TEAMS) {
            reject(`La stanza è piena (massimo ${MAX_TEAMS} squadre)`);
            return;
        }

        const team: Team = {
            id: randomUUID(),
            name: teamName,
            color,
            score: 0,
            token: createTeamToken(),
            socketId: socket.id,
            isConnected: true,
        };

        enterRoom(socket, roomId);
        store.addTeam(roomId, team);

        io.to(roomId).emit("TEAM_CREATED", publicTeam(team));
        socket.emit("MY_TEAM", { team: publicTeam(team), token: team.token });
        const updatedRoom = store.getRoom(roomId);
        if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

        console.log(`[Socket] Team ${teamName} created in room ${roomId}`);
    }, { event: "JOIN_REJECTED", message: `Scegli un nome da 1 a ${MAX_TEAM_NAME} caratteri e un colore` });

    // Another phone takes over a team (only if its phone is gone)
    on("JOIN_TEAM", schemas.joinTeam, ({ roomId, teamId }) => {
        const team = store.getTeam(roomId, teamId);
        if (!team) {
            reject("Squadra non trovata");
            return;
        }
        const owned = store.getTeamBySocketId(roomId, socket.id);
        if (isHeldByAnotherPhone(io, team, socket.id) || (owned && owned.id !== teamId)) {
            reject("Questa squadra è già collegata a un telefono");
            return;
        }

        enterRoom(socket, roomId);
        // Taking over a team replaces its secret, so the old phone loses it
        team.token = createTeamToken();
        store.updateTeamSocket(roomId, teamId, socket.id);
        socket.emit("MY_TEAM", { team: publicTeam(team), token: team.token });
        const updatedRoom = store.getRoom(roomId);
        if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);
        console.log(`[Socket] Team ${team.name} associated to socket ${socket.id} in room ${roomId}`);
    });

    // Team buzzes
    on("BUZZ", schemas.room, ({ roomId }) => {
        const room = store.getRoom(roomId);
        if (!room) {
            socket.emit("ERROR", { message: "Room not found" });
            return;
        }

        // The team is the one this socket holds, never one named in the payload
        const team = store.getTeamBySocketId(roomId, socket.id);
        if (!team) return;

        // Late or locked-out presses are normal during a game: ignore quietly
        if (!room.buzzerState.isOpen || room.buzzerState.lockedTeams.includes(team.id)) return;

        const buzzTimestamp = Date.now();
        const updatedRoom = store.setBuzzWinner(roomId, team.id, buzzTimestamp);
        if (updatedRoom) {
            io.to(roomId).emit("BUZZ_WINNER", { team: publicTeam(team) });
            broadcastRoomState(io, roomId, updatedRoom);
            console.log(`[Socket] Team ${team.name} buzzed first in room ${roomId} at ${buzzTimestamp}`);
        }
    });

    // Same phone coming back after a reload or a dropped connection
    on("RECONNECT", schemas.reconnect, ({ roomId, teamId, token }) => {
        const room = store.getRoom(roomId);
        if (room) enterRoom(socket, roomId);

        const team = isValidTeamToken(store.getTeam(roomId, teamId), token)
            ? store.updateTeamSocket(roomId, teamId, socket.id)
            : undefined;

        const currentRoom = store.getRoom(roomId);
        if (team && currentRoom) {
            broadcastRoomState(io, roomId, currentRoom);
            sendSnapshot(socket, currentRoom);
            socket.to(roomId).emit("TEAM_RECONNECTED", publicTeam(team));
            console.log(`[Socket] Team ${team.name} successfully reconnected to room ${roomId}`);
        } else {
            // The phone still gets the room, so it can pick or create a team
            if (currentRoom) sendSnapshot(socket, currentRoom);
            socket.emit("RECONNECT_FAILED", { message: "Team session not found or expired" });
        }
    });

    // Screen/Admin joins room as observer
    on("JOIN_AS_OBSERVER", schemas.room, ({ roomId }) => {
        const room = store.getRoom(roomId);
        if (!room) {
            socket.emit("ERROR", { message: "Room not found" });
            return;
        }
        enterRoom(socket, roomId);
        sendSnapshot(socket, room);
        console.log(`[Socket] Observer joined room ${roomId}`);
    });

    // Handle disconnection
    socket.on("disconnect", () => {
        // Find and mark team as disconnected in all rooms
        const rooms = store.getAllRooms();
        for (const room of rooms) {
            const team = store.setTeamDisconnected(room.id, socket.id);
            if (team) {
                io.to(room.id).emit("TEAM_DISCONNECTED", publicTeam(team));
                const updatedRoom = store.getRoom(room.id);
                if (updatedRoom) broadcastRoomState(io, room.id, updatedRoom);
                console.log(`[Socket] Team ${team.name} disconnected from room ${room.id}`);

                // Cleanup timer if all teams are now disconnected
                store.cleanupTimerIfRoomEmpty(room.id);
            }
        }
        console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
}
