// Master only: round flow, buzzer and what gets revealed on screen
import { store } from "../store";
import { publicTeam } from "../publicView";
import { schemas } from "../schemas";
import { announceRoundState, broadcastRound, broadcastRoomState } from "./broadcast";
import type { SocketContext } from "./context";

export function registerRoundHandlers({ io, socket, on }: SocketContext): void {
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
}
