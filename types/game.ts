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
    penaltyOnTimeout?: boolean; // Deduct penalty from all teams when timer expires (BUZZER only)
    // IMAGE_SLIDE fields
    caption?: string; // Optional caption overlay for IMAGE_SLIDE rounds
    // CLUE_REVEAL fields
    clues?: string[]; // Array of clues revealed one at a time
    pointsDecrement?: number; // Points lost per clue revealed (default 0)
}

export type RoundType = "BUZZER" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "LIST_GUESSING" | "IMAGE_SLIDE" | "CLUE_REVEAL";

export interface Room {
    id: string;
    gameId: string;
    status: RoomStatus;
    currentRoundIndex: number;
    teams: Team[];
    buzzerState: BuzzerState;
    revealedAnswers: number[]; // Indices of revealed list answers
    answeredTeams: string[]; // IDs of teams who have answered current round
    lastActivity: string; // ISO timestamp of last room activity
    timer?: { duration: number; expiresAt: number }; // Active timer state
    answersOpenAt?: number; // Epoch ms when MC/TF answers can be shown/accepted
    mediaRevealed?: boolean; // Whether round media is visible on the screen
    serverTimestamp?: number; // Injected at emit time for client-side clock sync
    revealedClues: number[]; // Indices of revealed clues for CLUE_REVEAL rounds
    totalRounds?: number; // Injected at emit time (clients never fetch the quiz)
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
    token?: string; // Secret of the owning phone, never broadcast
    socketId?: string; // Socket associato al telefono della squadra
    isConnected?: boolean; // Stato di connessione del telefono della squadra
}

export interface BuzzerState {
    isOpen: boolean;
    winnerTeamId?: string;
    winnerTimestamp?: number; // Timestamp del primo buzz
    lockedTeams: string[]; // Team che non possono più buzzare
}

// Socket Events Types
export interface JoinRoomPayload {
    roomId: string;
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
    teamId: string;
}

export interface AdminPayload {
    roomId: string;
}

export interface MarkAnswerPayload {
    roomId: string;
}

export interface SubmitAnswerPayload {
    roomId: string;
    teamId: string;
    answer: string;
}

export interface RevealAnswerPayload {
    roomId: string;
    answerIndex: number;
    teamId: string; // The team that guessed it
}

export interface RevealCluePayload {
    roomId: string;
    clueIndex: number;
}
