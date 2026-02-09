// JSON Storage for games persistence
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import { Game } from "../types/game";
import path from "path";
import { existsSync, mkdirSync, writeFileSync } from "fs";

interface DatabaseSchema {
    games: Game[];
}

const dbPath = path.join(process.cwd(), "data", "games.json");
const defaultData: DatabaseSchema = { games: [] };

let db: Low<DatabaseSchema> | null = null;

async function getDb(): Promise<Low<DatabaseSchema>> {
    if (db) return db;

    // Ensure data directory exists
    const dataDir = path.dirname(dbPath);
    if (!existsSync(dataDir)) {
        mkdirSync(dataDir, { recursive: true });
    }

    // Ensure file exists
    if (!existsSync(dbPath)) {
        writeFileSync(dbPath, JSON.stringify(defaultData, null, 2));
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
