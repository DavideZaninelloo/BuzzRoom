// Socket.io event handlers
import { Server, Socket } from "socket.io";
import { store } from "./store";
import { isValidAdminToken } from "./adminToken";
import { randomUUID } from "crypto";
import { z } from "zod";
import { publicRoom, publicRound, publicTeam } from "./publicView";
import { MAX_TEAM_NAME, MAX_TEAMS, schemas } from "./schemas";
import { createTeamToken, isValidTeamToken } from "./teamToken";
import { Round, Room, Team } from "../types/game";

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

// Sockets of one game are split in two groups: the host (admin cookie) gets
// full round data, everyone else only gets the public view
const hostGroup = (roomId: string) => `${roomId}:host`;
const publicGroup = (roomId: string) => `${roomId}:public`;

function roomView(room: Room): Room {
    return publicRoom(room, store.getGame(room.gameId)?.rounds.length);
}

// Helper: broadcast ROOM_STATE with server timestamp for clock sync
function broadcastRoomState(io: Server, roomId: string, room: Room): void {
    io.to(roomId).emit("ROOM_STATE", roomView(room));
}

function enterRoom(socket: Socket, roomId: string): void {
    socket.join(roomId);
    socket.join(socket.data.isAdmin ? hostGroup(roomId) : publicGroup(roomId));
}

// Room state plus, if a round is in progress, the round itself
function sendSnapshot(socket: Socket, room: Room): void {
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

function broadcastRound(io: Server, room: Room, round: Round, event: "ROUND_START" | "ROUND_UPDATED"): void {
    const payload = { roundIndex: room.currentRoundIndex, answersOpenAt: room.answersOpenAt };
    io.to(hostGroup(room.id)).emit(event, { ...payload, round });
    io.to(publicGroup(room.id)).emit(event, { ...payload, round: publicRound(round, room) });
}

// Clue rounds open the buzzer right away: players buzz as soon as they know
function announceRoundState(io: Server, roomId: string, round: Round): void {
    const opened = round.type === "CLUE_REVEAL" ? store.openBuzzer(roomId) : undefined;
    if (opened) io.to(roomId).emit("BUZZ_OPEN", { lockedTeams: opened.buzzerState.lockedTeams });
    const room = opened ?? store.getRoom(roomId);
    if (room) broadcastRoomState(io, roomId, room);
}

// A team is taken while the phone that holds it is still connected
function isHeldByAnotherPhone(io: Server, team: Team, socketId: string): boolean {
    return !!team.socketId && team.socketId !== socketId && io.sockets.sockets.has(team.socketId);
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

        // Wrap every game handler: validate the payload, normalize the room id
        // and turn any thrown error into an ERROR event instead of a crash.
        const on = <S extends z.ZodType>(
            event: string,
            schema: S,
            handler: (payload: z.output<S>) => void,
            invalid: { event: string; message: string } = { event: "ERROR", message: `Invalid payload for ${event}` }
        ) => {
            socket.on(event, (raw: unknown) => {
                try {
                    const parsed = schema.safeParse(raw);
                    if (!parsed.success) {
                        socket.emit(invalid.event, { message: invalid.message });
                        return;
                    }
                    handler(parsed.data);
                } catch (err) {
                    console.error(`[Socket] Error in ${event} handler:`, err);
                    socket.emit("ERROR", { message: "Internal server error" });
                }
            });
        };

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

        // === ADMIN EVENTS ===

        // Admin starts round
        on("START_ROUND", schemas.room, ({ roomId }) => {
            console.log(`[Socket] START_ROUND received for room ${roomId}`);

            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) {
                socket.emit("ERROR", { message: "Game not found" });
                return;
            }

            const round = game.rounds[room.currentRoundIndex];
            if (!round) {
                socket.emit("ERROR", { message: "No more rounds" });
                return;
            }

            console.log(`[Socket] Starting round ${room.currentRoundIndex + 1}: "${round.question}"`);

            // Reset buzzer state, revealed answers, revealed clues, and answered teams for new round
            store.resetBuzzerState(roomId);
            store.resetRevealedAnswers(roomId);
            store.resetRevealedClues(roomId);
            store.resetAnsweredTeams(roomId);
            const answersOpenAt = Date.now() + 1500;
            store.updateRoom(roomId, {
                status: "ROUND_INTRO",
                answersOpenAt,
                mediaRevealed: false,
            });

            // answersOpenAt travels with ROUND_START so clients don't wait for ROOM_STATE
            const startedRoom = store.getRoom(roomId);
            if (startedRoom) broadcastRound(io, startedRoom, round, "ROUND_START");

            announceRoundState(io, roomId, round);

            console.log(`[Socket] Round ${room.currentRoundIndex + 1} started in room ${roomId}, sent to ${io.sockets.adapter.rooms.get(roomId)?.size || 0} clients`);
        });

        // Admin opens buzzer
        on("OPEN_BUZZER", schemas.room, ({ roomId }) => {

            // IMAGE_SLIDE rounds never use a buzzer
            const openBuzzerRoom = store.getRoom(roomId);
            if (openBuzzerRoom) {
                const openBuzzerGame = store.getGame(openBuzzerRoom.gameId);
                const openBuzzerRound = openBuzzerGame?.rounds[openBuzzerRoom.currentRoundIndex];
                if (openBuzzerRound?.type === "IMAGE_SLIDE") {
                    socket.emit("ERROR", { message: "IMAGE_SLIDE non usa il buzzer" });
                    return;
                }
            }

            const updatedRoom = store.openBuzzer(roomId);

            if (updatedRoom) {
                // FIX: Include lockedTeams in BUZZ_OPEN so clients can immediately update lock state
                io.to(roomId).emit("BUZZ_OPEN", { lockedTeams: updatedRoom.buzzerState.lockedTeams });
                broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Buzzer opened in room ${roomId}`);
            }
        });

        // Admin closes buzzer
        on("CLOSE_BUZZER", schemas.room, ({ roomId }) => {
            const updatedRoom = store.closeBuzzer(roomId);

            if (updatedRoom) {
                io.to(roomId).emit("BUZZ_CLOSED", {});
                broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Buzzer closed in room ${roomId}`);
            }
        });

        // Admin marks answer as correct
        on("MARK_CORRECT", schemas.room, ({ roomId }) => {
            const room = store.getRoom(roomId);

            if (!room || !room.buzzerState.winnerTeamId) {
                socket.emit("ERROR", { message: "No active answer to mark" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];

            // CLUE_REVEAL: points decrease with each revealed clue
            let points: number;
            if (round?.type === "CLUE_REVEAL") {
                const revealedCount = room.revealedClues?.length ?? 0;
                const decrement = round.pointsDecrement ?? 0;
                points = Math.max(0, (round.points || 10) - revealedCount * decrement);
            } else {
                points = round?.points || 10;
            }

            const teamId = room.buzzerState.winnerTeamId;

            const teamBefore = store.getTeam(roomId, teamId);
            const oldScore = teamBefore?.score ?? 0;

            store.updateTeamScore(roomId, teamId, points);
            store.updateRoom(roomId, { status: "SCORING" });

            const team = store.getTeam(roomId, teamId);
            const updatedRoom = store.getRoom(roomId);

            io.to(roomId).emit("ANSWER_CORRECT", { team: team && publicTeam(team), points });
            // FIX: Dedicated SCORE_UPDATED event with delta for immediate score animation
            io.to(roomId).emit("SCORE_UPDATED", { teamId, points, newScore: (team?.score ?? oldScore + points) });
            if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

            console.log(`[Socket] Correct answer! Team ${team?.name} earned ${points} points`);
        });

        // Admin marks answer as wrong
        on("MARK_WRONG", schemas.room, ({ roomId }) => {
            const room = store.getRoom(roomId);

            if (!room || !room.buzzerState.winnerTeamId) {
                socket.emit("ERROR", { message: "No active answer to mark" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            const penalty = round?.penalty || 0;
            const teamId = room.buzzerState.winnerTeamId;

            // Apply penalty
            if (penalty > 0) {
                store.updateTeamScore(roomId, teamId, -penalty);
            }

            // Lock the team
            store.lockTeam(roomId, teamId);

            const team = store.getTeam(roomId, teamId);

            io.to(roomId).emit("ANSWER_WRONG", { team: team && publicTeam(team), penalty });

            // FIX: Emit TEAM_LOCKED immediately so clients update UI without waiting for ROOM_STATE
            io.to(roomId).emit("TEAM_LOCKED", { teamId });

            // FIX: Emit SCORE_UPDATED with delta
            if (penalty > 0) {
                io.to(roomId).emit("SCORE_UPDATED", { teamId, points: -penalty, newScore: team?.score ?? 0 });
            }

            // If allowRetry is enabled, reopen buzzer for other teams
            if (round?.allowRetry) {
                const updatedRoom = store.updateRoom(roomId, {
                    status: "BUZZ_OPEN",
                    buzzerState: {
                        ...room.buzzerState,
                        isOpen: true,
                        winnerTeamId: undefined,
                        winnerTimestamp: undefined,
                    },
                });

                if (updatedRoom) {
                    // FIX: Include lockedTeams in BUZZ_OPEN for immediate client-side lock update
                    io.to(roomId).emit("BUZZ_OPEN", { lockedTeams: updatedRoom.buzzerState.lockedTeams });
                    broadcastRoomState(io, roomId, updatedRoom);
                }
            } else {
                store.updateRoom(roomId, { status: "ROUND_END" });
                io.to(roomId).emit("ROUND_END", {});
                const updatedRoom = store.getRoom(roomId);
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);
            }

            console.log(`[Socket] Wrong answer! Team ${team?.name} penalized ${penalty} points`);
        });

        // Admin goes to next round
        on("NEXT_ROUND", schemas.room, ({ roomId }) => {
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const nextIndex = room.currentRoundIndex + 1;

            if (nextIndex >= game.rounds.length) {
                // Game ended
                store.updateRoom(roomId, { status: "GAME_END" });
                const updatedRoom = store.getRoom(roomId);
                // A game can end with no teams at all: then there is no winner
                const best = [...(updatedRoom?.teams ?? [])].sort((a, b) => b.score - a.score)[0];
                const winner = best && publicTeam(best);

                io.to(roomId).emit("GAME_END", { winner });
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Game ended in room ${roomId}. Winner: ${winner?.name}`);
            } else {
                const nextRound = game.rounds[nextIndex];
                const answersOpenAt = Date.now() + 1500;
                store.updateRoom(roomId, {
                    currentRoundIndex: nextIndex,
                    status: "ROUND_INTRO",
                    answersOpenAt,
                    mediaRevealed: false,
                });
                store.resetBuzzerState(roomId);
                store.resetAnsweredTeams(roomId);
                store.resetRevealedAnswers(roomId);
                store.resetRevealedClues(roomId);

                io.to(roomId).emit("ROUND_END", {});
                if (nextRound) {
                    const startedRoom = store.getRoom(roomId);
                    if (startedRoom) broadcastRound(io, startedRoom, nextRound, "ROUND_START");
                }
                if (nextRound) announceRoundState(io, roomId, nextRound);
                console.log(`[Socket] Moving to round ${nextIndex + 1} in room ${roomId}`);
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

        // Team submits answer (MC / TF)
        on("SUBMIT_ANSWER", schemas.submitAnswer, ({ roomId, answer }) => {
            const room = store.getRoom(roomId);
            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const team = store.getTeamBySocketId(roomId, socket.id);
            if (!team) {
                socket.emit("ERROR", { message: "Team not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            if (!round) return;

            if (round.type !== "MULTIPLE_CHOICE" && round.type !== "TRUE_FALSE") {
                socket.emit("ERROR", { message: "Round does not accept direct answers" });
                return;
            }

            if (["LOBBY", "ROUND_END", "GAME_END", "SCORING"].includes(room.status)) {
                socket.emit("ERROR", { message: "Round not accepting answers right now" });
                return;
            }

            if (room.answersOpenAt && Date.now() < room.answersOpenAt) {
                socket.emit("ERROR", { message: "Answers not open yet" });
                return;
            }

            // Check if team already answered this round
            if (room.answeredTeams.includes(team.id)) {
                console.log(`[Socket] Team ${team.name} tried to answer again. Ignored.`);
                return;
            }

            // Mark team as answered
            store.addAnsweredTeam(roomId, team.id);

            if (!round.correctAnswer) {
                socket.emit("ERROR", { message: "Correct answer not configured" });
                return;
            }

            // Check if the answer is correct
            const isCorrect = round.correctAnswer === answer;

            if (isCorrect) {
                const oldScore = team.score;
                store.updateTeamScore(roomId, team.id, round.points);

                const updatedTeam = store.getTeam(roomId, team.id);
                io.to(roomId).emit("ANSWER_CORRECT", { team: updatedTeam && publicTeam(updatedTeam), points: round.points });
                // FIX: Dedicated SCORE_UPDATED event with delta
                io.to(roomId).emit("SCORE_UPDATED", { teamId: team.id, points: round.points, newScore: (updatedTeam?.score ?? oldScore + round.points) });
                const updatedRoom = store.getRoom(roomId);
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

                console.log(`[Socket] Team ${team.name} answered correctly! +${round.points}`);
            } else {
                // Apply penalty if any
                if (round.penalty > 0) {
                    store.updateTeamScore(roomId, team.id, -round.penalty);
                }

                const updatedTeam = store.getTeam(roomId, team.id);
                io.to(roomId).emit("ANSWER_WRONG", { team: updatedTeam && publicTeam(updatedTeam), penalty: round.penalty });
                // FIX: Dedicated SCORE_UPDATED event with delta
                if (round.penalty > 0) {
                    io.to(roomId).emit("SCORE_UPDATED", { teamId: team.id, points: -round.penalty, newScore: updatedTeam?.score ?? 0 });
                }
                const updatedRoom = store.getRoom(roomId);
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

                console.log(`[Socket] Team ${team.name} answered wrong! -${round.penalty}`);
            }
        });

        // Admin reveals an answer in List Guessing mode
        on("REVEAL_ANSWER", schemas.revealAnswer, ({ roomId, answerIndex, teamId }) => {
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            if (!round || round.type !== "LIST_GUESSING") return;

            if (answerIndex >= (round.listAnswers?.length ?? 0) || !store.getTeam(roomId, teamId)) {
                socket.emit("ERROR", { message: "Risposta o squadra non valida" });
                return;
            }

            // Check if answer was already revealed (prevent duplicate points)
            if (room.revealedAnswers.includes(answerIndex)) {
                console.log(`[Socket] Answer ${answerIndex} already revealed, ignoring duplicate reveal`);
                return;
            }

            // Reveal the answer
            store.revealAnswer(roomId, answerIndex);

            // Award points to the team
            const teamBefore = store.getTeam(roomId, teamId);
            const oldScore = teamBefore?.score ?? 0;
            store.updateTeamScore(roomId, teamId, round.points);

            const team = store.getTeam(roomId, teamId);
            const updatedRoom = store.getRoom(roomId);

            if (updatedRoom) broadcastRound(io, updatedRoom, round, "ROUND_UPDATED");
            io.to(roomId).emit("ANSWER_REVEALED", {
                answerIndex,
                team: team && publicTeam(team),
                answer: round.listAnswers?.[answerIndex] || "",
            });
            // FIX: SCORE_UPDATED for list guessing too
            io.to(roomId).emit("SCORE_UPDATED", { teamId, points: round.points, newScore: (team?.score ?? oldScore + round.points) });
            if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

            console.log(`[Socket] Answer #${answerIndex + 1} revealed! Team ${team?.name} +${round.points}`);
        });

        // Admin reveals a clue in CLUE_REVEAL mode
        on("REVEAL_CLUE", schemas.revealClue, ({ roomId, clueIndex }) => {
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            if (!round || round.type !== "CLUE_REVEAL") {
                socket.emit("ERROR", { message: "Round non supporta gli indizi" });
                return;
            }

            if (!round.clues || clueIndex >= round.clues.length) {
                socket.emit("ERROR", { message: "Indizio non valido" });
                return;
            }

            // Prevent double reveal
            if (room.revealedClues.includes(clueIndex)) {
                console.log(`[Socket] Clue ${clueIndex} already revealed in room ${roomId}, ignoring`);
                return;
            }

            const updatedRoom = store.revealClue(roomId, clueIndex);
            if (updatedRoom) {
                broadcastRound(io, updatedRoom, round, "ROUND_UPDATED");
                io.to(roomId).emit("CLUE_REVEALED", { clueIndex });
                broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Clue #${clueIndex + 1} revealed in room ${roomId}`);
            }
        });

        // Admin reveals media on screen
        on("REVEAL_MEDIA", schemas.room, ({ roomId }) => {
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            if (!round || !round.mediaUrl) {
                socket.emit("ERROR", { message: "No media to reveal in this round" });
                return;
            }

            const updatedRoom = store.revealMedia(roomId);
            if (updatedRoom) {
                // FIX: Dedicated MEDIA_REVEALED event so screen updates immediately without waiting for ROOM_STATE
                io.to(roomId).emit("MEDIA_REVEALED", {
                    mediaUrl: round.mediaUrl,
                    mediaType: round.mediaType,
                });
                broadcastRoomState(io, roomId, updatedRoom);
            }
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
    });
}
