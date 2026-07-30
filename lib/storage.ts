// JSON Storage for games persistence
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import { Game, Room } from "../types/game";
import path from "path";
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "fs";

interface DatabaseSchema {
    games: Game[];
    rooms: Room[];
}

const dbPath = path.join(process.cwd(), "data", "games.json");
const examplePath = path.join(process.cwd(), "data", "games.example.json");
const defaultData: DatabaseSchema = { games: [], rooms: [] };

let db: Low<DatabaseSchema> | null = null;

async function getDb(): Promise<Low<DatabaseSchema>> {
    if (db) return db;

    // Ensure data directory exists
    const dataDir = path.dirname(dbPath);
    if (!existsSync(dataDir)) {
        mkdirSync(dataDir, { recursive: true });
    }

    // First run: seed from the demo quiz if present, so a fresh clone has a
    // playable game out of the box (data/games.json itself is gitignored)
    if (!existsSync(dbPath)) {
        if (existsSync(examplePath)) {
            try {
                const example = readFileSync(examplePath, "utf-8");
                JSON.parse(example); // validate before copying
                writeFileSync(dbPath, example);
                console.log("[Storage] Seeded data/games.json from games.example.json");
            } catch {
                writeFileSync(dbPath, JSON.stringify(defaultData, null, 2));
            }
        } else {
            writeFileSync(dbPath, JSON.stringify(defaultData, null, 2));
        }
    }

    const adapter = new JSONFile<DatabaseSchema>(dbPath);
    db = new Low<DatabaseSchema>(adapter, defaultData);
    await db.read();

    if (!db.data) {
        db.data = defaultData;
        await db.write();
    }

    return db;
}

export async function initStorage(): Promise<void> {
    await getDb();
    console.log("[Storage] Database initialized");
}

export async function getGames(): Promise<Game[]> {
    const database = await getDb();
    await database.read();
    return database.data?.games || [];
}

export async function saveGame(game: Game): Promise<void> {
    const database = await getDb();
    await database.read();

    if (!database.data) {
        database.data = defaultData;
    }

    const existingIndex = database.data.games.findIndex((g) => g.id === game.id);
    if (existingIndex !== -1) {
        database.data.games[existingIndex] = game;
    } else {
        database.data.games.push(game);
    }

    await database.write();
}

export async function deleteGame(gameId: string): Promise<boolean> {
    const database = await getDb();
    await database.read();

    if (!database.data) return false;

    const index = database.data.games.findIndex((g) => g.id === gameId);
    if (index !== -1) {
        database.data.games.splice(index, 1);
        await database.write();
        return true;
    }
    return false;
}

export async function getGame(gameId: string): Promise<Game | undefined> {
    const database = await getDb();
    await database.read();
    return database.data?.games.find((g) => g.id === gameId);
}

// Room storage functions
let saveRoomDebounceTimer: NodeJS.Timeout | null = null;
const pendingSaves = new Map<string, Room>();

export async function saveRoom(room: Room): Promise<void> {
    // Add to pending saves
    pendingSaves.set(room.id, room);

    // Clear existing timer
    if (saveRoomDebounceTimer) {
        clearTimeout(saveRoomDebounceTimer);
    }

    // Debounce: save after 2 seconds of no changes
    saveRoomDebounceTimer = setTimeout(async () => {
        const database = await getDb();
        await database.read();

        if (!database.data) {
            database.data = { games: [], rooms: [] };
        }
        if (!database.data.rooms) {
            database.data.rooms = [];
        }

        // Process all pending saves
        for (const [roomId, roomData] of pendingSaves.entries()) {
            const existingIndex = database.data.rooms.findIndex((r) => r.id === roomId);
            if (existingIndex !== -1) {
                database.data.rooms[existingIndex] = roomData;
            } else {
                database.data.rooms.push(roomData);
            }
        }

        await database.write();
        console.log(`[Storage] Saved ${pendingSaves.size} room(s) to disk`);
        pendingSaves.clear();
    }, 2000);
}

export async function loadRooms(): Promise<Room[]> {
    const database = await getDb();
    await database.read();
    if (!database.data) {
        database.data = { games: [], rooms: [] };
    }
    return database.data.rooms || [];
}

export async function deleteStoredRoom(roomId: string): Promise<boolean> {
    const database = await getDb();
    await database.read();

    if (!database.data) {
        database.data = { games: [], rooms: [] };
        return false;
    }
    if (!database.data.rooms) {
        database.data.rooms = [];
        return false;
    }

    const index = database.data.rooms.findIndex((r) => r.id === roomId);
    if (index !== -1) {
        database.data.rooms.splice(index, 1);
        await database.write();
        console.log(`[Storage] Deleted room ${roomId}`);
        return true;
    }
    return false;
}

// Force immediate flush of pending saves (used for graceful shutdown)
export async function flushPendingSaves(): Promise<void> {
    // Clear debounce timer
    if (saveRoomDebounceTimer) {
        clearTimeout(saveRoomDebounceTimer);
        saveRoomDebounceTimer = null;
    }

    // If no pending saves, nothing to do
    if (pendingSaves.size === 0) {
        return;
    }

    console.log(`[Storage] Flushing ${pendingSaves.size} pending save(s)...`);

    const database = await getDb();
    await database.read();

    if (!database.data) {
        database.data = { games: [], rooms: [] };
    }
    if (!database.data.rooms) {
        database.data.rooms = [];
    }

    // Process all pending saves
    for (const [roomId, roomData] of pendingSaves.entries()) {
        const existingIndex = database.data.rooms.findIndex((r) => r.id === roomId);
        if (existingIndex !== -1) {
            database.data.rooms[existingIndex] = roomData;
        } else {
            database.data.rooms.push(roomData);
        }
    }

    await database.write();
    console.log(`[Storage] ✓ Flushed ${pendingSaves.size} room(s) to disk`);
    pendingSaves.clear();
}

