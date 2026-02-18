"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Game, Room } from "@/types/game";

export default function AdminDashboard() {
    const router = useRouter();
    const [games, setGames] = useState<Game[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [showNewGame, setShowNewGame] = useState(false);
    const [newGameName, setNewGameName] = useState("");
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        fetchGames();
        fetchRooms();
    }, []);

    const fetchGames = async () => {
        try {
            const res = await fetch("/api/games");
            const data = await res.json();
            setGames(data);
        } catch (error) {
            console.error("Error fetching games:", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchRooms = async () => {
        try {
            const res = await fetch("/api/rooms");
            const data = await res.json();
            setRooms(data);
        } catch (error) {
            console.error("Error fetching rooms:", error);
        }
    };

    const deleteRoom = async (roomId: string) => {
        if (!confirm("Sei sicuro di voler eliminare questa room?")) return;

        try {
            await fetch(`/api/rooms/${roomId}`, { method: "DELETE" });
            setRooms(rooms.filter((r) => r.id !== roomId));
        } catch (error) {
            console.error("Error deleting room:", error);
        }
    };

    const createGame = async () => {
        if (!newGameName.trim()) return;

        setCreating(true);
        try {
            const res = await fetch("/api/games", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: newGameName, rounds: [] }),
            });
            const game = await res.json();
            router.push(`/admin/game/${game.id}`);
        } catch (error) {
            console.error("Error creating game:", error);
        } finally {
            setCreating(false);
        }
    };

    const deleteGame = async (gameId: string) => {
        if (!confirm("Sei sicuro di voler eliminare questa partita?")) return;

        try {
            await fetch(`/api/games/${gameId}`, { method: "DELETE" });
            setGames(games.filter((g) => g.id !== gameId));
        } catch (error) {
            console.error("Error deleting game:", error);
        }
    };

    const startRoom = async (gameId: string) => {
        try {
            const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
            const res = await fetch(`${baseUrl}/api/rooms`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ gameId }),
                credentials: "include",
            });

            if (!res.ok) {
                const errorBody = await res.json().catch(() => null);
                const message =
                    (errorBody as { error?: string } | null)?.error ??
                    `Failed to create room (status ${res.status})`;
                console.error("Error starting room (API error):", message);
                alert(`Errore nell'avvio della room: ${message}`);
                return;
            }

            const data = await res.json();
            if (!data?.room?.id) {
                console.error("Error starting room: invalid response payload", data);
                alert("Errore nell'avvio della room: risposta non valida dal server.");
                return;
            }

            router.push(`/admin/game/${gameId}/live?roomId=${data.room.id}`);
        } catch (error) {
            console.error("Error starting room (network failure):", error);
            alert("Errore di rete durante l'avvio della room. Controlla che il server sia in esecuzione.");
        }
    };

    return (
        <div className="min-h-screen bg-background">
            <div className="max-w-6xl mx-auto p-6 md:p-12">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-12 gap-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-2">
                            <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary via-accent to-secondary">
                                Game Master
                            </span>
                        </h1>
                        <p className="text-muted-foreground text-lg">Gestisci le tue partite e avvia sessioni live</p>
                    </div>
                    <div className="flex gap-4">
                        <button
                            onClick={async () => {
                                await fetch("/api/auth/logout", { method: "POST" });
                                router.push("/admin/login");
                            }}
                            className="btn btn-outline px-6 py-3 text-lg border-white/10 hover:bg-white/5"
                        >
                            Logout
                        </button>
                        <button
                            onClick={() => setShowNewGame(true)}
                            className="btn btn-primary px-8 py-3 text-lg shadow-lg shadow-primary/20"
                        >
                            + Nuova Partita
                        </button>
                    </div>
                </div>

                {/* New Game Modal */}
                {showNewGame && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="card glass w-full max-w-md animate-fade-in border-white/10 shadow-2xl">
                            <h2 className="text-2xl font-bold mb-6">Crea Nuova Partita</h2>
                            <div className="space-y-4">
                                <div>
                                    <label className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2 block">Nome Evento</label>
                                    <input
                                        type="text"
                                        placeholder="Es. Quiz di Natale 2024"
                                        className="input bg-black/20 border-white/10 focus:border-primary h-12"
                                        value={newGameName}
                                        onChange={(e) => setNewGameName(e.target.value)}
                                        onKeyDown={(e) => e.key === "Enter" && createGame()}
                                        autoFocus
                                    />
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <button
                                        onClick={() => setShowNewGame(false)}
                                        className="btn btn-outline flex-1 border-white/10 hover:bg-white/5"
                                    >
                                        Annulla
                                    </button>
                                    <button
                                        onClick={createGame}
                                        className="btn btn-primary flex-1"
                                        disabled={creating || !newGameName.trim()}
                                    >
                                        {creating ? "Creando..." : "Crea Partita"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Active Rooms Section */}
                {rooms.length > 0 && (
                    <div className="mb-12">
                        <h2 className="text-2xl font-bold mb-6">🎮 Room Attive</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {rooms.map((room) => {
                                const game = games.find((g) => g.id === room.gameId);
                                const lastActivity = new Date(room.lastActivity);
                                const now = new Date();
                                const hoursSince = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60));

                                return (
                                    <div key={room.id} className="card glass hover:bg-white/5 transition-all group flex flex-col h-full border-white/5">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent/20 to-secondary/20 flex items-center justify-center text-xl text-accent border border-white/5">
                                                📡
                                            </div>
                                            <button
                                                onClick={() => deleteRoom(room.id)}
                                                className="text-muted-foreground hover:text-danger hover:bg-danger/10 p-2 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                                title="Elimina Room"
                                            >
                                                🗑️
                                            </button>
                                        </div>

                                        <div className="flex-1 mb-4">
                                            <h3 className="text-lg font-bold mb-1 line-clamp-1" title={room.id}>
                                                {room.id}
                                            </h3>
                                            <p className="text-sm text-muted-foreground mb-3">{game?.name || "Game non trovato"}</p>

                                            <div className="flex flex-wrap gap-2 text-xs">
                                                <span className="bg-white/5 px-2 py-1 rounded">
                                                    👥 {room.players.length} player{room.players.length !== 1 ? "s" : ""}
                                                </span>
                                                <span className="bg-white/5 px-2 py-1 rounded">
                                                    🏆 {room.teams.length} team{room.teams.length !== 1 ? "s" : ""}
                                                </span>
                                                <span className="bg-white/5 px-2 py-1 rounded">
                                                    📍 Round {room.currentRoundIndex + 1}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="text-xs text-muted-foreground border-t border-white/5 pt-3">
                                            {hoursSince < 1 ? (
                                                <span className="text-green-500">🟢 Attiva ora</span>
                                            ) : (
                                                <span>🕒 {hoursSince}h fa</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Games List */}
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="card h-48 animate-pulse bg-surface/50 border-white/5"></div>
                        ))}
                    </div>
                ) : games.length === 0 ? (
                    <div className="text-center py-24 border border-dashed border-white/10 rounded-3xl bg-surface/30">
                        <div className="text-7xl mb-6 opacity-50">📝</div>
                        <h2 className="text-2xl font-bold mb-2">Nessuna partita trovata</h2>
                        <p className="text-muted-foreground mb-8">Crea la tua prima partita per iniziare a giocare</p>
                        <button onClick={() => setShowNewGame(true)} className="btn btn-primary">
                            Crea Prima Partita
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {games.map((game) => (
                            <div key={game.id} className="card glass hover:bg-white/5 transition-all group flex flex-col h-full border-white/5">
                                <div className="flex justify-between items-start mb-6">
                                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-xl text-primary border border-white/5">
                                        🎮
                                    </div>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); deleteGame(game.id); }}
                                        className="text-muted-foreground hover:text-danger hover:bg-danger/10 p-2 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                        title="Elimina"
                                    >
                                        🗑️
                                    </button>
                                </div>

                                <div className="flex-1 mb-6">
                                    <h3 className="text-xl font-bold mb-2 line-clamp-1" title={game.name}>{game.name}</h3>
                                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1.5 bg-white/5 px-2 py-1 rounded">
                                            ❓ {game.rounds.length} Round{game.rounds.length !== 1 ? "s" : ""}
                                        </span>
                                        <span className="opacity-60">
                                            {new Date(game.createdAt).toLocaleDateString("it-IT")}
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mt-auto">
                                    <button
                                        onClick={() => router.push(`/admin/game/${game.id}`)}
                                        className="btn btn-outline text-sm hover:border-primary/50 hover:bg-primary/5 border-white/10"
                                    >
                                        Modifica
                                    </button>
                                    <button
                                        onClick={() => startRoom(game.id)}
                                        className="btn btn-primary text-sm shadow-lg shadow-primary/10"
                                        disabled={game.rounds.length === 0}
                                    >
                                        ▶️ Avvia
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
