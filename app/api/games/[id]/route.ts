// API Route for single game operations
import { NextRequest, NextResponse } from "next/server";
import * as storage from "@/lib/storage";
import { store } from "@/lib/store";
import { Game } from "@/types/game";
import { requireAdmin } from "@/lib/adminAuth";

// GET - Get single game
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const { id } = await params;
        const game = await storage.getGame(id);

        if (!game) {
            return NextResponse.json({ error: "Game not found" }, { status: 404 });
        }

        return NextResponse.json(game);
    } catch (error) {
        console.error("Error fetching game:", error);
        return NextResponse.json({ error: "Failed to fetch game" }, { status: 500 });
    }
}

// PUT - Update game
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const { id } = await params;
        const body = await request.json();

        const existingGame = await storage.getGame(id);
        if (!existingGame) {
            return NextResponse.json({ error: "Game not found" }, { status: 404 });
        }

        const updatedGame: Game = {
            ...existingGame,
            ...body,
            id, // Ensure ID doesn't change
        };

        await storage.saveGame(updatedGame);
        store.updateGame(id, updatedGame);

        return NextResponse.json(updatedGame);
    } catch (error) {
        console.error("Error updating game:", error);
        return NextResponse.json({ error: "Failed to update game" }, { status: 500 });
    }
}

// DELETE - Delete game
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = requireAdmin(request);
        if (auth) return auth;

        const { id } = await params;
        const deleted = await storage.deleteGame(id);

        if (!deleted) {
            return NextResponse.json({ error: "Game not found" }, { status: 404 });
        }

        store.deleteGame(id);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting game:", error);
        return NextResponse.json({ error: "Failed to delete game" }, { status: 500 });
    }
}
