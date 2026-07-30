// Socket.io event handlers
import { Server, Socket } from "socket.io";
import { store } from "./store";
import { isValidAdminToken } from "./adminToken";
import { v4 as uuidv4 } from "uuid";
import {
    JoinRoomPayload,
    CreateTeamPayload,
    JoinTeamPayload,
    BuzzPayload,
    AdminPayload,
    SubmitAnswerPayload,
    RevealAnswerPayload,
    RevealCluePayload,
    Room,
    Team,
} from "../types/game";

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

// Helper: broadcast ROOM_STATE with server timestamp for clock sync
function broadcastRoomState(io: Server, roomId: string, room: Room): void {
    io.to(roomId).emit("ROOM_STATE", { ...room, serverTimestamp: Date.now() });
}

// Helper: send ROOM_STATE to a single socket with server timestamp
function sendRoomState(socket: Socket, room: Room): void {
    socket.emit("ROOM_STATE", { ...room, serverTimestamp: Date.now() });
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

        // Wrap every game handler: validate the payload has a roomId,
        // normalize it to uppercase in one place, and turn any thrown error
        // into an ERROR event instead of crashing the connection or process.
        const on = <T extends { roomId: string }>(
            event: string,
            handler: (payload: T) => void
        ) => {
            socket.on(event, (raw: unknown) => {
                try {
                    const payload = raw as T | undefined;
                    if (!payload || typeof payload.roomId !== "string" || payload.roomId.trim() === "") {
                        socket.emit("ERROR", { message: `Invalid payload for ${event}` });
                        return;
                    }
                    handler({ ...payload, roomId: payload.roomId.toUpperCase() });
                } catch (err) {
                    console.error(`[Socket] Error in ${event} handler:`, err);
                    socket.emit("ERROR", { message: "Internal server error" });
                }
            });
        };

        // Client joins a room (no player entity, only teams)
        on("JOIN_ROOM", (payload: JoinRoomPayload) => {
            const { roomId: rawRoomId } = payload;
            const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase

            console.log(`[Socket] JOIN_ROOM request: roomId=${roomId} (raw: ${rawRoomId})`);
            console.log(`[Socket] Available rooms:`, store.getAllRooms().map(r => r.id));

            const room = store.getRoom(roomId);

            if (!room) {
                console.error(`[Socket] Room ${roomId} not found! Available:`, store.getAllRooms().map(r => r.id));
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            socket.join(roomId);

            // Send current room state to the new player
            const currentRoom = store.getRoom(roomId);
            if (currentRoom) sendRoomState(socket, currentRoom);

            // If a round is in progress, also send the current round data
            if (currentRoom && currentRoom.status !== "LOBBY" && currentRoom.status !== "GAME_END") {
                const game = store.getGame(currentRoom.gameId);
                if (game) {
                    const round = game.rounds[currentRoom.currentRoundIndex];
                    if (round) {
                        console.log(`[Socket] Sending current round to joining player: "${round.question}"`);
                        socket.emit("ROUND_START", {
                            round,
                            roundIndex: currentRoom.currentRoundIndex,
                            answersOpenAt: currentRoom.answersOpenAt,
                        });
                    }
                }
            }

            console.log(`[Socket] Client joined room ${roomId}`);
        });

        // Client creates a team (one phone == one team)
        on("CREATE_TEAM", (payload: CreateTeamPayload) => {
            const { roomId, teamName, color } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const team: Team = {
                id: uuidv4(),
                name: teamName,
                color,
                score: 0,
                socketId: socket.id,
                isConnected: true,
            };

            store.addTeam(roomId, team);

            io.to(roomId).emit("TEAM_CREATED", team);
            // FIX: wrap in { team } so client can correctly destructure payload.team
            socket.emit("MY_TEAM", { team });
            const updatedRoom = store.getRoom(roomId);
            if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

            console.log(`[Socket] Team ${teamName} created in room ${roomId}`);
        });

        // Client joins existing team (handoff telefono alla squadra)
        on("JOIN_TEAM", (payload: JoinTeamPayload) => {
            const { roomId, teamId } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const team = store.updateTeamSocket(roomId, teamId, socket.id);
            if (team) {
                // FIX: wrap in { team } to match client handler expectation
                socket.emit("MY_TEAM", { team });
                const updatedRoom = store.getRoom(roomId);
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Team ${team.name} associated to socket ${socket.id} in room ${roomId}`);
            }
        });

        // Team buzzes
        on("BUZZ", (payload: BuzzPayload) => {
            const { roomId, teamId: payloadTeamId } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            // Check if buzzer is open
            if (!room.buzzerState.isOpen) {
                socket.emit("ERROR", { message: "Buzzer is not open" });
                return;
            }

            // FIX: Prefer team lookup by socket ID to prevent spoofing
            const teamBySocket = store.getTeamBySocketId(roomId, socket.id);
            const teamByPayload = payloadTeamId ? store.getTeam(roomId, payloadTeamId) : undefined;
            const team = teamBySocket || teamByPayload;

            if (!team) {
                socket.emit("ERROR", { message: "Team not found" });
                return;
            }

            // FIX: Validate socket ownership — reject if team has a different socket registered
            if (team.socketId && team.socketId !== socket.id) {
                console.warn(`[Socket] BUZZ rejected: socket ${socket.id} doesn't own team ${team.name} (owner: ${team.socketId})`);
                socket.emit("ERROR", { message: "Socket mismatch — riconnettiti per giocare" });
                return;
            }

            // Check if team is locked
            if (room.buzzerState.lockedTeams.includes(team.id)) {
                socket.emit("ERROR", { message: "Your team cannot buzz anymore on this question" });
                return;
            }

            // Use timestamp to determine winner (race condition safe)
            const buzzTimestamp = Date.now();

            // Check if someone already buzzed
            if (room.buzzerState.winnerTeamId && room.buzzerState.winnerTimestamp) {
                console.log(`[Socket] Team ${team.name} buzzed late (${buzzTimestamp - room.buzzerState.winnerTimestamp}ms after winner)`);
                return;
            }

            // Set this team as the winner (first to buzz)
            const updatedRoom = store.setBuzzWinner(roomId, team.id, buzzTimestamp);
            if (updatedRoom) {
                io.to(roomId).emit("BUZZ_WINNER", { team });
                broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Team ${team.name} buzzed first in room ${roomId} at ${buzzTimestamp}`);
            }
        });

        // Team reconnects
        on("RECONNECT", (payload: { roomId: string; teamId: string }) => {
            const { roomId, teamId } = payload;

            console.log(`[Socket] RECONNECT attempt for team ${teamId} in room ${roomId}`);

            const team = store.updateTeamSocket(roomId, teamId, socket.id);

            if (team) {
                socket.join(roomId);
                const currentRoom = store.getRoom(roomId);
                if (currentRoom) sendRoomState(socket, currentRoom);

                // If a round is in progress, also send the current round data
                if (currentRoom && currentRoom.status !== "LOBBY" && currentRoom.status !== "GAME_END") {
                    const game = store.getGame(currentRoom.gameId);
                    if (game) {
                        const round = game.rounds[currentRoom.currentRoundIndex];
                        if (round) {
                            console.log(`[Socket] Sending current round to reconnecting team: "${round.question}"`);
                            socket.emit("ROUND_START", {
                                round,
                                roundIndex: currentRoom.currentRoundIndex,
                                answersOpenAt: currentRoom.answersOpenAt,
                            });
                        }
                    }
                }

                socket.to(roomId).emit("TEAM_RECONNECTED", team);
                console.log(`[Socket] Team ${team.name} successfully reconnected to room ${roomId}`);
            } else {
                socket.emit("RECONNECT_FAILED", { message: "Team session not found or expired" });
                console.log(`[Socket] Team ${teamId} not found in room ${roomId} for reconnect`);
            }
        });

        // === ADMIN EVENTS ===

        // Admin starts round
        on("START_ROUND", (payload: AdminPayload) => {
            const { roomId } = payload;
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

            // FIX: Include answersOpenAt in ROUND_START payload so clients don't need to wait for ROOM_STATE
            io.to(roomId).emit("ROUND_START", {
                round,
                roundIndex: room.currentRoundIndex,
                answersOpenAt,
            });

            // CLUE_REVEAL: auto-open buzzer immediately (players can buzz as soon as clues are revealed)
            if (round.type === "CLUE_REVEAL") {
                const openedRoom = store.openBuzzer(roomId);
                if (openedRoom) {
                    io.to(roomId).emit("BUZZ_OPEN", { lockedTeams: openedRoom.buzzerState.lockedTeams });
                    broadcastRoomState(io, roomId, openedRoom);
                    console.log(`[Socket] CLUE_REVEAL: buzzer auto-opened in room ${roomId}`);
                }
            } else {
                const updatedRoom = store.getRoom(roomId);
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);
            }

            console.log(`[Socket] Round ${room.currentRoundIndex + 1} started in room ${roomId}, sent to ${io.sockets.adapter.rooms.get(roomId)?.size || 0} clients`);
        });

        // Admin opens buzzer
        on("OPEN_BUZZER", (payload: AdminPayload) => {
            const { roomId } = payload;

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
        on("CLOSE_BUZZER", (payload: AdminPayload) => {
            const { roomId } = payload;
            const updatedRoom = store.closeBuzzer(roomId);

            if (updatedRoom) {
                io.to(roomId).emit("BUZZ_CLOSED", {});
                broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Buzzer closed in room ${roomId}`);
            }
        });

        // Admin marks answer as correct
        on("MARK_CORRECT", (payload: AdminPayload) => {
            const { roomId } = payload;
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

            io.to(roomId).emit("ANSWER_CORRECT", { team, points });
            // FIX: Dedicated SCORE_UPDATED event with delta for immediate score animation
            io.to(roomId).emit("SCORE_UPDATED", { teamId, points, newScore: (team?.score ?? oldScore + points) });
            if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

            console.log(`[Socket] Correct answer! Team ${team?.name} earned ${points} points`);
        });

        // Admin marks answer as wrong
        on("MARK_WRONG", (payload: AdminPayload) => {
            const { roomId } = payload;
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

            io.to(roomId).emit("ANSWER_WRONG", { team, penalty });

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
        on("NEXT_ROUND", (payload: AdminPayload) => {
            const { roomId } = payload;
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
                const winner = updatedRoom?.teams.reduce((prev, curr) =>
                    curr.score > prev.score ? curr : prev
                );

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
                    // FIX: Include answersOpenAt in ROUND_START payload
                    io.to(roomId).emit("ROUND_START", { round: nextRound, roundIndex: nextIndex, answersOpenAt });
                }
                const updatedRoom = store.getRoom(roomId);
                if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Moving to round ${nextIndex + 1} in room ${roomId}`);
            }
        });

        // Screen/Admin joins room as observer
        on("JOIN_AS_OBSERVER", (payload: { roomId: string }) => {
            const { roomId } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            socket.join(roomId);
            sendRoomState(socket, room);

            // If a round is in progress, also send the current round data
            if (room.status !== "LOBBY" && room.status !== "GAME_END") {
                const game = store.getGame(room.gameId);
                if (game) {
                    const round = game.rounds[room.currentRoundIndex];
                    if (round) {
                        console.log(`[Socket] Sending current round to observer: "${round.question}"`);
                        socket.emit("ROUND_START", {
                            round,
                            roundIndex: room.currentRoundIndex,
                            answersOpenAt: room.answersOpenAt,
                        });
                    }
                }
            }

            console.log(`[Socket] Observer joined room ${roomId}`);
        });

        // Team submits answer (MC / TF)
        on("SUBMIT_ANSWER", (payload: SubmitAnswerPayload) => {
            const { roomId, teamId, answer } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            // FIX: Validate socket ownership
            const teamBySocket = store.getTeamBySocketId(roomId, socket.id);
            const teamByPayload = store.getTeam(roomId, teamId);
            const team = teamBySocket || teamByPayload;

            if (!team) {
                socket.emit("ERROR", { message: "Team not found" });
                return;
            }

            if (team.socketId && team.socketId !== socket.id) {
                socket.emit("ERROR", { message: "Socket mismatch — riconnettiti per giocare" });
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
                io.to(roomId).emit("ANSWER_CORRECT", { team: updatedTeam, points: round.points });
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
                io.to(roomId).emit("ANSWER_WRONG", { team: updatedTeam, penalty: round.penalty });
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
        on("REVEAL_ANSWER", (payload: RevealAnswerPayload) => {
            const { roomId, answerIndex, teamId } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            if (!round || round.type !== "LIST_GUESSING") return;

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

            io.to(roomId).emit("ANSWER_REVEALED", {
                answerIndex,
                team,
                answer: round.listAnswers?.[answerIndex] || "",
            });
            // FIX: SCORE_UPDATED for list guessing too
            io.to(roomId).emit("SCORE_UPDATED", { teamId, points: round.points, newScore: (team?.score ?? oldScore + round.points) });
            if (updatedRoom) broadcastRoomState(io, roomId, updatedRoom);

            console.log(`[Socket] Answer #${answerIndex + 1} revealed! Team ${team?.name} +${round.points}`);
        });

        // Admin reveals a clue in CLUE_REVEAL mode
        on("REVEAL_CLUE", (payload: RevealCluePayload) => {
            const { roomId, clueIndex } = payload;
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

            if (!round.clues || clueIndex >= round.clues.length || clueIndex < 0) {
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
                io.to(roomId).emit("CLUE_REVEALED", { clueIndex });
                broadcastRoomState(io, roomId, updatedRoom);
                console.log(`[Socket] Clue #${clueIndex + 1} revealed in room ${roomId}`);
            }
        });

        // Admin reveals media on screen
        on("REVEAL_MEDIA", (payload: AdminPayload) => {
            const { roomId } = payload;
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
                    io.to(room.id).emit("TEAM_DISCONNECTED", team);
                    console.log(`[Socket] Team ${team.name} disconnected from room ${room.id}`);

                    // Cleanup timer if all teams are now disconnected
                    store.cleanupTimerIfRoomEmpty(room.id);
                }
            }
            console.log(`[Socket] Client disconnected: ${socket.id}`);
        });
    });
}
