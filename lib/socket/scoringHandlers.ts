// Everything that moves points: Master verdicts and answers sent by phones
import { store } from "../store";
import { publicTeam } from "../publicView";
import { schemas } from "../schemas";
import { broadcastRound, broadcastRoomState } from "./broadcast";
import type { SocketContext } from "./context";

export function registerScoringHandlers({ io, socket, on }: SocketContext): void {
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
}
