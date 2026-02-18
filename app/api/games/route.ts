// API Route for Games CRUD
import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { Game } from "@/types/game";
import * as storage from "@/lib/storage";
import { store } from "@/lib/store";
import { requireAdmin } from "@/lib/adminAuth";

// GET - List all games
export async function GET() {
    try {
        const games = await storage.getGames();
        return NextResponse.json(games);
    } catch (error) {
        console.error("Error fetching games:", error);
        return NextResponse.json({ error: "Failed to fetch games" }, { status: 500 });
    }
}

// POST - Create a new game
export async function POST(request: NextRequest) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const body = await request.json();
        const { name, rounds } = body;

        if (!name) {
            return NextResponse.json({ error: "Game name is required" }, { status: 400 });
        }

        const game: Game = {
            id: uuidv4(),
            name,
            createdAt: new Date().toISOString(),
            rounds: rounds || [],
        };

        await storage.saveGame(game);
        store.addGame(game);

        return NextResponse.json(game, { status: 201 });
    } catch (error) {
        console.error("Error creating game:", error);
        return NextResponse.json({ error: "Failed to create game" }, { status: 500 });
    }
}
