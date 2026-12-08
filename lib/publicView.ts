// What phones and the TV are allowed to see. Anything not passed through here
// is readable by every player from the browser's network tab.
import type { Room, Round, Team } from "../types/game";

export function publicTeam(team: Team): Team {
    return {
        id: team.id,
        name: team.name,
        color: team.color,
        score: team.score,
        isConnected: team.isConnected,
    };
}

export function publicRoom(room: Room, totalRounds?: number): Room {
    return { ...room, teams: room.teams.map(publicTeam), totalRounds, serverTimestamp: Date.now() };
}

// Unrevealed entries become "" so that counts and positions stay the same
function maskUnrevealed(items: string[] | undefined, revealed: number[]): string[] | undefined {
    return items?.map((item, i) => (revealed.includes(i) ? item : ""));
}

export function publicRound(round: Round, room: Room): Round {
    const visible: Round = { ...round };
    delete visible.correctAnswer;

    if (round.type === "LIST_GUESSING") {
        visible.listAnswers = maskUnrevealed(round.listAnswers, room.revealedAnswers);
    }
    if (round.type === "CLUE_REVEAL") {
        visible.question = ""; // the question is the solution to guess
        visible.clues = maskUnrevealed(round.clues, room.revealedClues);
    }
    return visible;
}
