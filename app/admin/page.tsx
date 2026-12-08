"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Game, Room } from "@/types/game";
import NewGameDialog from "./NewGameDialog";
import RoomList from "./RoomList";

export default function AdminDashboard() {
    const router = useRouter();
    const [games, setGames] = useState<Game[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [showNewGame, setShowNewGame] = useState(false);
    const [newGameName, setNewGameName] = useState("");
    const [creating, setCreating] = useState(false);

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

    useEffect(() => {
        // Deferred so the first state update does not happen inside the effect body
        const id = setTimeout(() => {
            void fetchGames();
            void fetchRooms();
        }, 0);
        return () => clearTimeout(id);
    }, []);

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
        <div className="mx-auto max-w-5xl p-6 md:p-10">
            <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-5xl font-extrabold">Regia</h1>
                <div className="flex gap-3">
                    <button
                        onClick={async () => {
                            await fetch("/api/auth/logout", { method: "POST" });
                            router.push("/admin/login");
                        }}
                        className="btn btn-outline"
                    >
                        Esci
                    </button>
                    <button onClick={() => setShowNewGame(true)} className="btn btn-primary">Nuovo quiz</button>
                </div>
            </header>

            {showNewGame && (
                <NewGameDialog
                    name={newGameName}
                    creating={creating}
                    onChange={setNewGameName}
                    onCreate={createGame}
                    onCancel={() => setShowNewGame(false)}
                />
            )}

            <RoomList rooms={rooms} games={games} onDelete={deleteRoom} />

            <h2 className="mb-3 text-xl font-extrabold">I tuoi quiz</h2>
            {loading ? (
                <p className="text-muted">Caricamento…</p>
            ) : games.length === 0 ? (
                <p className="card py-12 text-center text-muted">Non hai ancora quiz. Creane uno con &quot;Nuovo quiz&quot;.</p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {games.map((game) => (
                        <li key={game.id} className="card flex flex-wrap items-center gap-4">
                            <div className="min-w-0 flex-1">
                                <h3 className="truncate text-xl font-extrabold">{game.name}</h3>
                                <p className="text-sm text-muted">
                                    {game.rounds.length} round · creato il {new Date(game.createdAt).toLocaleDateString("it-IT")}
                                </p>
                            </div>
                            <button onClick={() => deleteGame(game.id)} className="btn btn-outline text-danger">Elimina</button>
                            <button onClick={() => router.push(`/admin/game/${game.id}`)} className="btn btn-outline">Modifica</button>
                            <button onClick={() => startRoom(game.id)} className="btn btn-primary" disabled={game.rounds.length === 0}>Avvia</button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
