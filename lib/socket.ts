// Socket.io event handlers
import { Server, Socket } from "socket.io";
import { store } from "./store";
import { v4 as uuidv4 } from "uuid";
import {
    JoinRoomPayload,
    CreateTeamPayload,
    JoinTeamPayload,
    BuzzPayload,
    AdminPayload,
    SubmitAnswerPayload,
    RevealAnswerPayload,
    Player,
    Team,
} from "../types/game";

export function initSocket(io: Server): void {
    io.on("connection", (socket: Socket) => {
        console.log(`[Socket] Client connected: ${socket.id}`);

        // Player joins a room
        socket.on("JOIN_ROOM", (payload: JoinRoomPayload) => {
            const { roomId: rawRoomId, playerName } = payload;
            const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase

            console.log(`[Socket] JOIN_ROOM request: roomId=${roomId} (raw: ${rawRoomId}), playerName=${playerName}`);
            console.log(`[Socket] Available rooms:`, store.getAllRooms().map(r => r.id));

            const room = store.getRoom(roomId);

            if (!room) {
                console.error(`[Socket] Room ${roomId} not found! Available:`, store.getAllRooms().map(r => r.id));
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            // Create new player
            const player: Player = {
                id: uuidv4(),
                socketId: socket.id,
                name: playerName,
                teamId: "", // Will be set when joining a team
                isConnected: true,
            };

            store.addPlayer(roomId, player);
            socket.join(roomId);

            // Send current room state to the new player
            const currentRoom = store.getRoom(roomId);
            socket.emit("ROOM_STATE", currentRoom);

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
                        });
                    }
                }
            }

            // Notify others
            socket.to(roomId).emit("PLAYER_JOINED", player);

            console.log(`[Socket] Player ${playerName} joined room ${roomId}`);
        });

        // Player creates a team
        socket.on("CREATE_TEAM", (payload: CreateTeamPayload) => {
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
            };

            store.addTeam(roomId, team);

            // Also join the creator to this team
            const player = store.getPlayerBySocketId(roomId, socket.id);
            if (player) {
                player.teamId = team.id;
            }

            io.to(roomId).emit("TEAM_CREATED", team);
            io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));

            console.log(`[Socket] Team ${teamName} created in room ${roomId}`);
        });

        // Player joins existing team
        socket.on("JOIN_TEAM", (payload: JoinTeamPayload) => {
            const { roomId, teamId } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const player = store.getPlayerBySocketId(roomId, socket.id);
            if (player) {
                player.teamId = teamId;
                io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));
                console.log(`[Socket] Player ${player.name} joined team ${teamId}`);
            }
        });

        // Player buzzes
        socket.on("BUZZ", (payload: BuzzPayload) => {
            const { roomId } = payload;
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

            const player = store.getPlayerBySocketId(roomId, socket.id);
            if (!player) {
                socket.emit("ERROR", { message: "Player not found" });
                return;
            }

            // Check if player's team is locked
            if (room.buzzerState.lockedTeams.includes(player.teamId)) {
                socket.emit("ERROR", { message: "Your team cannot buzz anymore on this question" });
                return;
            }

            // Use timestamp to determine winner (race condition safe)
            const buzzTimestamp = Date.now();

            // Check if someone already buzzed
            if (room.buzzerState.winnerId && room.buzzerState.winnerTimestamp) {
                // Someone already buzzed, ignore this one
                console.log(`[Socket] Player ${player.name} buzzed late (${buzzTimestamp - room.buzzerState.winnerTimestamp}ms after winner)`);
                return;
            }

            // Set this player as the winner (first to buzz)
            const updatedRoom = store.setBuzzWinner(roomId, player.id, player.teamId, buzzTimestamp);
            if (updatedRoom) {
                const team = store.getTeam(roomId, player.teamId);
                io.to(roomId).emit("BUZZ_WINNER", { player, team });
                io.to(roomId).emit("ROOM_STATE", updatedRoom);
                console.log(`[Socket] Player ${player.name} buzzed first in room ${roomId} at ${buzzTimestamp}`);
            }
        });

        // Player reconnects
        socket.on("RECONNECT", (payload: { roomId: string; playerId: string }) => {
            const { roomId, playerId } = payload;

            console.log(`[Socket] RECONNECT attempt for player ${playerId} in room ${roomId}`);

            const player = store.updatePlayerSocket(roomId, playerId, socket.id);

            if (player) {
                socket.join(roomId);
                const currentRoom = store.getRoom(roomId);
                socket.emit("ROOM_STATE", currentRoom);

                // If a round is in progress, also send the current round data
                if (currentRoom && currentRoom.status !== "LOBBY" && currentRoom.status !== "GAME_END") {
                    const game = store.getGame(currentRoom.gameId);
                    if (game) {
                        const round = game.rounds[currentRoom.currentRoundIndex];
                        if (round) {
                            console.log(`[Socket] Sending current round to reconnecting player: "${round.question}"`);
                            socket.emit("ROUND_START", {
                                round,
                                roundIndex: currentRoom.currentRoundIndex,
                            });
                        }
                    }
                }

                socket.to(roomId).emit("PLAYER_RECONNECTED", player);
                console.log(`[Socket] Player ${player.name} successfully reconnected to room ${roomId}`);
            } else {
                socket.emit("RECONNECT_FAILED", { message: "Player session not found or expired" });
                console.log(`[Socket] Player ${playerId} not found in room ${roomId} for reconnect`);
            }
        });

        // === ADMIN EVENTS ===

        // Admin starts round
        socket.on("START_ROUND", (payload: AdminPayload) => {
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

            // Reset buzzer state, revealed answers, and answered players for new round
            store.resetBuzzerState(roomId);
            store.resetRevealedAnswers(roomId);
            store.resetAnsweredPlayers(roomId);
            const answersOpenAt = Date.now() + 1500;
            store.updateRoom(roomId, {
                status: "ROUND_INTRO",
                answersOpenAt,
                mediaRevealed: false,
            });

            io.to(roomId).emit("ROUND_START", {
                round,
                roundIndex: room.currentRoundIndex,
            });
            io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));

            console.log(`[Socket] Round ${room.currentRoundIndex + 1} started in room ${roomId}, sent to ${io.sockets.adapter.rooms.get(roomId)?.size || 0} clients`);
        });

        // Admin opens buzzer
        socket.on("OPEN_BUZZER", (payload: AdminPayload) => {
            const { roomId } = payload;
            const updatedRoom = store.openBuzzer(roomId);

            if (updatedRoom) {
                io.to(roomId).emit("BUZZ_OPEN", {});
                io.to(roomId).emit("ROOM_STATE", updatedRoom);
                console.log(`[Socket] Buzzer opened in room ${roomId}`);
            }
        });

        // Admin closes buzzer
        socket.on("CLOSE_BUZZER", (payload: AdminPayload) => {
            const { roomId } = payload;
            const updatedRoom = store.closeBuzzer(roomId);

            if (updatedRoom) {
                io.to(roomId).emit("BUZZ_CLOSED", {});
                io.to(roomId).emit("ROOM_STATE", updatedRoom);
                console.log(`[Socket] Buzzer closed in room ${roomId}`);
            }
        });

        // Admin marks answer as correct
        socket.on("MARK_CORRECT", (payload: AdminPayload) => {
            const { roomId } = payload;
            const room = store.getRoom(roomId);

            if (!room || !room.buzzerState.winnerTeamId) {
                socket.emit("ERROR", { message: "No active answer to mark" });
                return;
            }

            const game = store.getGame(room.gameId);
            if (!game) return;

            const round = game.rounds[room.currentRoundIndex];
            const points = round?.points || 10;

            store.updateTeamScore(roomId, room.buzzerState.winnerTeamId, points);
            store.updateRoom(roomId, { status: "SCORING" });

            const team = store.getTeam(roomId, room.buzzerState.winnerTeamId);
            const updatedRoom = store.getRoom(roomId);

            io.to(roomId).emit("ANSWER_CORRECT", { team, points });
            io.to(roomId).emit("SCORE_UPDATE", updatedRoom?.teams);
            io.to(roomId).emit("ROOM_STATE", updatedRoom);

            console.log(`[Socket] Correct answer! Team ${team?.name} earned ${points} points`);
        });

        // Admin marks answer as wrong
        socket.on("MARK_WRONG", (payload: AdminPayload) => {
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

            // If allowRetry is enabled, reopen buzzer for other teams
            if (round?.allowRetry) {
                // Reopen buzzer but keep locked teams (persist to storage)
                const updatedRoom = store.updateRoom(roomId, {
                    status: "BUZZ_OPEN",
                    buzzerState: {
                        ...room.buzzerState,
                        isOpen: true,
                        winnerId: undefined,
                        winnerTeamId: undefined,
                        winnerTimestamp: undefined,
                    },
                });

                if (updatedRoom) {
                    io.to(roomId).emit("BUZZ_OPEN", { lockedTeams: updatedRoom.buzzerState.lockedTeams });
                    io.to(roomId).emit("ROOM_STATE", updatedRoom);
                }
            } else {
                store.updateRoom(roomId, { status: "ROUND_END" });
                io.to(roomId).emit("ROUND_END", {});
            }

            io.to(roomId).emit("SCORE_UPDATE", store.getRoom(roomId)?.teams);

            console.log(`[Socket] Wrong answer! Team ${team?.name} penalized ${penalty} points`);
        });

        // Admin goes to next round
        socket.on("NEXT_ROUND", (payload: AdminPayload) => {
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
                io.to(roomId).emit("ROOM_STATE", updatedRoom);
                console.log(`[Socket] Game ended in room ${roomId}. Winner: ${winner?.name}`);
            } else {
                store.updateRoom(roomId, {
                    currentRoundIndex: nextIndex,
                    status: "ROUND_INTRO",
                    answersOpenAt: undefined,
                    mediaRevealed: false,
                });
                store.resetBuzzerState(roomId);
                store.resetAnsweredPlayers(roomId);
                store.resetRevealedAnswers(roomId);

                io.to(roomId).emit("ROUND_END", {});
                io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));
                console.log(`[Socket] Moving to round ${nextIndex + 1} in room ${roomId}`);
            }
        });

        // Screen/Admin joins room as observer
        socket.on("JOIN_AS_OBSERVER", (payload: { roomId: string }) => {
            const { roomId } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            socket.join(roomId);
            socket.emit("ROOM_STATE", room);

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
                        });
                    }
                }
            }

            console.log(`[Socket] Observer joined room ${roomId}`);
        });

        // Player submits answer (MC / TF)
        socket.on("SUBMIT_ANSWER", (payload: SubmitAnswerPayload) => {
            const { roomId, playerId, answer } = payload;
            const room = store.getRoom(roomId);

            if (!room) {
                socket.emit("ERROR", { message: "Room not found" });
                return;
            }

            const player = store.getPlayer(roomId, playerId);
            if (!player) {
                socket.emit("ERROR", { message: "Player not found" });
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

            // Check if player already answered this round
            if (room.answeredPlayers.includes(playerId)) {
                console.log(`[Socket] Player ${player.name} tried to answer again. Ignored.`);
                return;
            }

            // Mark player as answered
            store.addAnsweredPlayer(roomId, playerId);

            if (!round.correctAnswer) {
                socket.emit("ERROR", { message: "Correct answer not configured" });
                return;
            }

            const team = store.getTeam(roomId, player.teamId);
            if (!team) return;

            // Check if the answer is correct
            const isCorrect = round.correctAnswer === answer;

            if (isCorrect) {
                store.updateTeamScore(roomId, player.teamId, round.points);
                // Keep status as it is (waiting for others or admin to proceed)
                // store.updateRoom(roomId, { status: "SCORING" }); // Don't change status immediately for MC/TF

                io.to(roomId).emit("ANSWER_CORRECT", { team: store.getTeam(roomId, player.teamId), points: round.points, player });
                io.to(roomId).emit("SCORE_UPDATE", store.getRoom(roomId)?.teams);
                io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));

                console.log(`[Socket] ${player.name} answered correctly! Team ${team.name} +${round.points}`);
            } else {
                // Apply penalty if any
                if (round.penalty > 0) {
                    store.updateTeamScore(roomId, player.teamId, -round.penalty);
                }

                io.to(roomId).emit("ANSWER_WRONG", { team: store.getTeam(roomId, player.teamId), penalty: round.penalty, player });
                io.to(roomId).emit("SCORE_UPDATE", store.getRoom(roomId)?.teams);
                io.to(roomId).emit("ROOM_STATE", store.getRoom(roomId));

                console.log(`[Socket] ${player.name} answered wrong! Team ${team.name} -${round.penalty}`);
            }
        });

        // Admin reveals an answer in List Guessing mode
        socket.on("REVEAL_ANSWER", (payload: RevealAnswerPayload) => {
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
            store.updateTeamScore(roomId, teamId, round.points);

            const team = store.getTeam(roomId, teamId);
            const updatedRoom = store.getRoom(roomId);

            io.to(roomId).emit("ANSWER_REVEALED", {
                answerIndex,
                team,
                answer: round.listAnswers?.[answerIndex] || "",
            });
            io.to(roomId).emit("SCORE_UPDATE", updatedRoom?.teams);
            io.to(roomId).emit("ROOM_STATE", updatedRoom);

            console.log(`[Socket] Answer #${answerIndex + 1} revealed! Team ${team?.name} +${round.points}`);
        });

        // Admin reveals media on screen
        socket.on("REVEAL_MEDIA", (payload: AdminPayload) => {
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
                io.to(roomId).emit("ROOM_STATE", updatedRoom);
            }
        });

        // Handle disconnection
        socket.on("disconnect", () => {
            // Find and mark player as disconnected in all rooms
            const rooms = store.getAllRooms();
            for (const room of rooms) {
                const player = store.setPlayerDisconnected(room.id, socket.id);
                if (player) {
                    io.to(room.id).emit("PLAYER_DISCONNECTED", player);
                    console.log(`[Socket] Player ${player.name} disconnected from room ${room.id}`);

                    // Cleanup timer if all players are now disconnected
                    store.cleanupTimerIfRoomEmpty(room.id);
                }
            }
            console.log(`[Socket] Client disconnected: ${socket.id}`);
        });
    });
}
