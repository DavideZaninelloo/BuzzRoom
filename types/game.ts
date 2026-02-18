// Types for the Realtime Quiz Game

export interface Game {
    id: string;
    name: string;
    createdAt: string;
    rounds: Round[];
}

export interface Round {
    id: string;
    type: RoundType;
    question: string;
    mediaUrl?: string;
    mediaType?: "audio" | "video" | "image";
    points: number;
    penalty: number;
    allowRetry: boolean; // Altri team possono rispondere dopo errore
    // New fields
    options?: string[];
    correctAnswer?: string;
    listAnswers?: string[];
    timeLimit?: number; // Timer duration in seconds for the round
}

export type RoundType = "BUZZER" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "LIST_GUESSING";

export interface Room {
    id: string;
    gameId: string;
    status: RoomStatus;
    currentRoundIndex: number;
    teams: Team[];
    players: Player[];
    buzzerState: BuzzerState;
    revealedAnswers: number[]; // Indices of revealed list answers
    answeredPlayers: string[]; // IDs of players who have answered current round
    lastActivity: string; // ISO timestamp of last room activity
    timer?: { duration: number; expiresAt: number }; // Active timer state
    answersOpenAt?: number; // Epoch ms when MC/TF answers can be shown/accepted
    mediaRevealed?: boolean; // Whether round media is visible on the screen
}

export type RoomStatus =
    | "LOBBY"
    | "ROUND_INTRO"
    | "BUZZ_OPEN"
    | "BUZZ_LOCKED"
    | "SCORING"
    | "ROUND_END"
    | "GAME_END";

export interface Team {
    id: string;
    name: string;
    color: string;
    score: number;
}

export interface Player {
    id: string;
    socketId: string;
    name: string;
    teamId: string;
    isConnected: boolean;
}

export interface BuzzerState {
    isOpen: boolean;
    winnerId?: string; // Player ID che ha buzzato
    winnerTeamId?: string;
    winnerTimestamp?: number; // Timestamp del primo buzz
    lockedTeams: string[]; // Team che non possono più buzzare
}

// Socket Events Types
export interface JoinRoomPayload {
    roomId: string;
    playerName: string;
}

export interface CreateTeamPayload {
    roomId: string;
    teamName: string;
    color: string;
}

export interface JoinTeamPayload {
    roomId: string;
    teamId: string;
}

export interface BuzzPayload {
    roomId: string;
    playerId: string;
}

export interface AdminPayload {
    roomId: string;
}

export interface MarkAnswerPayload {
    roomId: string;
}

export interface SubmitAnswerPayload {
    roomId: string;
    playerId: string;
    answer: string;
}

export interface RevealAnswerPayload {
    roomId: string;
    answerIndex: number;
    teamId: string; // The team that guessed it
}
