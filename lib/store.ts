// In-memory store for game state
import { Room, Team, Player, Game } from "../types/game";
import type { Server as SocketServer } from "socket.io";
import * as storage from "./storage";

// Use global object to persist state across hot reloads in dev mode
declare global {
    var gameStore: {
        rooms: Map<string, Room>;
        games: Game[];
        initialized: boolean;
    } | undefined;
}

// Initialize or reuse global store (singleton pattern)
if (!global.gameStore || !global.gameStore.initialized) {
    const existingRooms = global.gameStore?.rooms || new Map<string, Room>();
    const existingGames = global.gameStore?.games || [];

    global.gameStore = {
        rooms: existingRooms,
        games: existingGames,
        initialized: true,
    };
    console.log("[Store] ✓ Initialized global store with", existingRooms.size, "existing rooms");
} else {
    console.log("[Store] ✓ Reusing global store with", global.gameStore.rooms.size, "rooms");
}

// Active rooms in memory
const rooms: Map<string, Room> = global.gameStore.rooms;

// Games storage (loaded from JSON)
let games: Game[] = global.gameStore.games;

const timerTimeouts = new Map<string, NodeJS.Timeout>();

export const store = {
    // Room operations
    createRoom(roomId: string, gameId: string): Room {
        const room: Room = {
            id: roomId,
            gameId,
            status: "LOBBY",
            currentRoundIndex: 0,
            teams: [],
            players: [],
            buzzerState: {
                isOpen: false,
                winnerId: undefined,
                winnerTeamId: undefined,
                winnerTimestamp: undefined,
                lockedTeams: [],
            },
            mediaRevealed: false,
            revealedAnswers: [],
            answeredPlayers: [],
            lastActivity: new Date().toISOString(),
        };
        rooms.set(roomId, room);
        console.log(`[Store] Room created: ${roomId}`);
        storage.saveRoom(room); // Auto-save
        return room;
    },

    getRoom(roomId: string): Room | undefined {
        return rooms.get(roomId);
    },

    updateRoom(roomId: string, updates: Partial<Room>): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            const updatedRoom = { ...room, ...updates, lastActivity: new Date().toISOString() };
            rooms.set(roomId, updatedRoom);
            storage.saveRoom(updatedRoom);
            return updatedRoom;
        }
        return undefined;
    },

    deleteRoom(roomId: string): boolean {
        // Clear any active timer before deleting room to prevent memory leak
        if (timerTimeouts.has(roomId)) {
            clearTimeout(timerTimeouts.get(roomId));
            timerTimeouts.delete(roomId);
            console.log(`[Store] Cleared timer for room ${roomId} before deletion`);
        }

        const deleted = rooms.delete(roomId);
        if (deleted) {
            storage.deleteStoredRoom(roomId);
        }
        return deleted;
    },

    // Team operations
    addTeam(roomId: string, team: Team): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.teams.push(team);
            room.lastActivity = new Date().toISOString();
            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    getTeam(roomId: string, teamId: string): Team | undefined {
        const room = rooms.get(roomId);
        return room?.teams.find((t) => t.id === teamId);
    },

    updateTeamScore(roomId: string, teamId: string, points: number): Team | undefined {
        const room = rooms.get(roomId);
        if (room) {
            const team = room.teams.find((t) => t.id === teamId);
            if (team) {
                team.score += points;
                room.lastActivity = new Date().toISOString();
                rooms.set(roomId, room);
                storage.saveRoom(room);
                return team;
            }
        }
        return undefined;
    },

    // Player operations
    addPlayer(roomId: string, player: Player): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.players.push(player);
            room.lastActivity = new Date().toISOString();
            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    getPlayer(roomId: string, playerId: string): Player | undefined {
        const room = rooms.get(roomId);
        return room?.players.find((p) => p.id === playerId);
    },

    getPlayerBySocketId(roomId: string, socketId: string): Player | undefined {
        const room = rooms.get(roomId);
        return room?.players.find((p) => p.socketId === socketId);
    },

    updatePlayerSocket(roomId: string, playerId: string, socketId: string): Player | undefined {
        const room = rooms.get(roomId);
        if (room) {
            const player = room.players.find((p) => p.id === playerId);
            if (player) {
                player.socketId = socketId;
                player.isConnected = true;
                rooms.set(roomId, room);
                return player;
            }
        }
        return undefined;
    },

    setPlayerDisconnected(roomId: string, socketId: string): Player | undefined {
        const room = rooms.get(roomId);
        if (room) {
            const player = room.players.find((p) => p.socketId === socketId);
            if (player) {
                player.isConnected = false;
                rooms.set(roomId, room);
                return player;
            }
        }
        return undefined;
    },

    // Buzzer operations
    openBuzzer(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        const game = games.find(g => g.id === room?.gameId);

        if (room && game) {
            const currentRound = game.rounds[room.currentRoundIndex];
            const timeLimit = currentRound?.timeLimit;

            // Clear any existing timer
            if (timerTimeouts.has(roomId)) {
                clearTimeout(timerTimeouts.get(roomId));
                timerTimeouts.delete(roomId);
            }

            let timerState = undefined;
            if (timeLimit && timeLimit > 0) {
                const duration = timeLimit;
                const expiresAt = Date.now() + (duration * 1000);
                timerState = { duration, expiresAt };

                // Set auto-close timeout
                const timeout = setTimeout(() => {
                    store.handleTimerExpire(roomId);
                }, duration * 1000);
                timerTimeouts.set(roomId, timeout);
                console.log(`[Timer] Started for room ${roomId}: ${duration}s`);
            }

            room.buzzerState = {
                isOpen: true,
                winnerId: undefined,
                winnerTeamId: undefined,
                winnerTimestamp: undefined,
                lockedTeams: room.buzzerState.lockedTeams,
            };
            room.status = "BUZZ_OPEN";
            room.timer = timerState;
            room.lastActivity = new Date().toISOString();

            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    closeBuzzer(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            // Clear timer
            if (timerTimeouts.has(roomId)) {
                clearTimeout(timerTimeouts.get(roomId));
                timerTimeouts.delete(roomId);
            }

            room.buzzerState.isOpen = false;
            room.status = "BUZZ_LOCKED";
            room.timer = undefined; // Process completed
            room.lastActivity = new Date().toISOString();

            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    handleTimerExpire(roomId: string) {
        console.log(`[Timer] Expired for room ${roomId}`);
        const room = rooms.get(roomId);
        if (room && room.status === "BUZZ_OPEN") {
            store.closeBuzzer(roomId);
            // Notify via socket (need access to io, or let the loop handle it)
            // Since store is separate, we rely on the caller or reference global io
            const io = (globalThis as typeof globalThis & { io?: SocketServer }).io;
            if (io) {
                io.to(roomId).emit("ROOM_STATE", room);
                io.to(roomId).emit("TIMER_EXPIRED");
            }
        }
    },

    setBuzzWinner(roomId: string, playerId: string, teamId: string, timestamp?: number): Room | undefined {
        const room = rooms.get(roomId);
        if (room && room.buzzerState.isOpen) {
            // Clear timer if someone buzzes in buzzer mode (assuming logic: buzz stops timer?)
            // OR does timer keep going? Usually buzz stops timer for that person?
            // If it's pure buzzer race, yes stop. If it's MC, no. 
            // But setBuzzWinner is for "Buzzer" mode usually.

            // For now, let's keep timer running for MC, but for Buzzer mode maybe stop it?
            // Actually, if someone wins the buzz, we usually stop everything in Buzzer mode.
            // But existing logic sets `isOpen: false`.

            // If we are closing buzzer, we should clear timer.
            if (timerTimeouts.has(roomId)) {
                clearTimeout(timerTimeouts.get(roomId));
                timerTimeouts.delete(roomId);
            }

            room.buzzerState = {
                isOpen: false,
                winnerId: playerId,
                winnerTeamId: teamId,
                winnerTimestamp: timestamp || Date.now(),
                lockedTeams: room.buzzerState.lockedTeams,
            };
            room.status = "BUZZ_LOCKED";
            room.timer = undefined;
            room.lastActivity = new Date().toISOString();

            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    lockTeam(roomId: string, teamId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room && !room.buzzerState.lockedTeams.includes(teamId)) {
            room.buzzerState.lockedTeams.push(teamId);
            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    resetBuzzerState(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            if (timerTimeouts.has(roomId)) {
                clearTimeout(timerTimeouts.get(roomId));
                timerTimeouts.delete(roomId);
            }

            room.buzzerState = {
                isOpen: false,
                winnerId: undefined,
                winnerTeamId: undefined,
                winnerTimestamp: undefined,
                lockedTeams: [],
            };
            room.timer = undefined;
            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    // Reveal answer for List Guessing
    revealAnswer(roomId: string, answerIndex: number): Room | undefined {
        const room = rooms.get(roomId);
        if (room && !room.revealedAnswers.includes(answerIndex)) {
            room.revealedAnswers.push(answerIndex);
            rooms.set(roomId, room);
            return room;
        }
        return room;
    },

    resetRevealedAnswers(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.revealedAnswers = [];
            rooms.set(roomId, room);
            return room;
        }
        return undefined;
    },

    // Track answered players for MC/TF
    addAnsweredPlayer(roomId: string, playerId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room && !room.answeredPlayers.includes(playerId)) {
            room.answeredPlayers.push(playerId);
            rooms.set(roomId, room);
            return room;
        }
        return room;
    },

    resetAnsweredPlayers(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.answeredPlayers = [];
            rooms.set(roomId, room);
            return room;
        }
        return undefined;
    },

    revealMedia(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            if (room.mediaRevealed) {
                return room;
            }
            room.mediaRevealed = true;
            room.lastActivity = new Date().toISOString();
            rooms.set(roomId, room);
            storage.saveRoom(room);
            return room;
        }
        return undefined;
    },

    // Games operations
    setGames(loadedGames: Game[]): void {
        games = loadedGames;
        global.gameStore!.games = loadedGames;
    },

    getGames(): Game[] {
        return games;
    },

    getGame(gameId: string): Game | undefined {
        return games.find((g) => g.id === gameId);
    },

    addGame(game: Game): void {
        games.push(game);
    },

    updateGame(gameId: string, updates: Partial<Game>): Game | undefined {
        const index = games.findIndex((g) => g.id === gameId);
        if (index !== -1) {
            games[index] = { ...games[index], ...updates };
            return games[index];
        }
        return undefined;
    },

    deleteGame(gameId: string): boolean {
        const index = games.findIndex((g) => g.id === gameId);
        if (index !== -1) {
            games.splice(index, 1);
            return true;
        }
        return false;
    },

    // Get all rooms
    getAllRooms(): Room[] {
        return Array.from(rooms.values());
    },

    // Load rooms from storage
    async loadRoomsFromStorage(): Promise<void> {
        const loadedRooms = await storage.loadRooms();
        for (const room of loadedRooms) {
            rooms.set(room.id, room);
        }
        console.log(`[Store] Loaded ${loadedRooms.length} room(s) from storage`);
    },

    // Cleanup timer if all players are disconnected (prevent resource waste)
    cleanupTimerIfRoomEmpty(roomId: string): void {
        const room = rooms.get(roomId);
        if (!room) return;

        // Check if ALL players are disconnected
        const hasConnectedPlayers = room.players.some(p => p.isConnected);

        if (!hasConnectedPlayers && room.players.length > 0) {
            // All players disconnected, clear timer to save resources
            if (timerTimeouts.has(roomId)) {
                clearTimeout(timerTimeouts.get(roomId));
                timerTimeouts.delete(roomId);
                console.log(`[Store] Cleared timer for room ${roomId} (all players disconnected)`);
            }
        }
    },
};
