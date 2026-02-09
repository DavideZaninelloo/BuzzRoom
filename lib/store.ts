// In-memory store for game state
import { Room, Team, Player, Game, BuzzerState } from "../types/game";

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
            revealedAnswers: [],
        };
        rooms.set(roomId, room);
        console.log(`[Store] Room created: ${roomId}`);
        return room;
    },

    getRoom(roomId: string): Room | undefined {
        return rooms.get(roomId);
    },

    updateRoom(roomId: string, updates: Partial<Room>): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            const updatedRoom = { ...room, ...updates };
            rooms.set(roomId, updatedRoom);
            return updatedRoom;
        }
        return undefined;
    },

    deleteRoom(roomId: string): boolean {
        return rooms.delete(roomId);
    },

    // Team operations
    addTeam(roomId: string, team: Team): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.teams.push(team);
            rooms.set(roomId, room);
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
                rooms.set(roomId, room);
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
            rooms.set(roomId, room);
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
        if (room) {
            room.buzzerState = {
                isOpen: true,
                winnerId: undefined,
                winnerTeamId: undefined,
                winnerTimestamp: undefined,
                lockedTeams: room.buzzerState.lockedTeams,
            };
            room.status = "BUZZ_OPEN";
            rooms.set(roomId, room);
            return room;
        }
        return undefined;
    },

    closeBuzzer(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.buzzerState.isOpen = false;
            room.status = "BUZZ_LOCKED";
            rooms.set(roomId, room);
            return room;
        }
        return undefined;
    },

    setBuzzWinner(roomId: string, playerId: string, teamId: string, timestamp?: number): Room | undefined {
        const room = rooms.get(roomId);
        if (room && room.buzzerState.isOpen) {
            room.buzzerState = {
                isOpen: false,
                winnerId: playerId,
                winnerTeamId: teamId,
                winnerTimestamp: timestamp || Date.now(),
                lockedTeams: room.buzzerState.lockedTeams,
            };
            room.status = "BUZZ_LOCKED";
            rooms.set(roomId, room);
            return room;
        }
        return undefined;
    },

    lockTeam(roomId: string, teamId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room && !room.buzzerState.lockedTeams.includes(teamId)) {
            room.buzzerState.lockedTeams.push(teamId);
            rooms.set(roomId, room);
            return room;
        }
        return undefined;
    },

    resetBuzzerState(roomId: string): Room | undefined {
        const room = rooms.get(roomId);
        if (room) {
            room.buzzerState = {
                isOpen: false,
                winnerId: undefined,
                winnerTeamId: undefined,
                winnerTimestamp: undefined,
                lockedTeams: [],
            };
            rooms.set(roomId, room);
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
};
