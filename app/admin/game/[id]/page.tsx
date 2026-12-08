"use client";

import { useState, useEffect, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import { Game, Round } from "@/types/game";
import RoundEditModal from "./RoundEditModal";
import RoundRow from "./RoundRow";

export default function GameEditor({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const [game, setGame] = useState<Game | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editingRound, setEditingRound] = useState<Round | null>(null);
    const [showRoundModal, setShowRoundModal] = useState(false);

    const fetchGame = useCallback(async () => {
        try {
            const res = await fetch(`/api/games/${id}`);
            if (!res.ok) throw new Error("Game not found");
            const data = await res.json();
            setGame(data);
        } catch (error) {
            console.error("Error fetching game:", error);
            router.push("/admin");
        } finally {
            setLoading(false);
        }
    }, [id, router]);

    useEffect(() => {
        // Deferred so no state update happens inside the effect body
        const id = setTimeout(() => void fetchGame(), 0);
        return () => clearTimeout(id);
    }, [fetchGame]);

    const saveGame = async (updatedGame: Game) => {
        setSaving(true);
        try {
            await fetch(`/api/games/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updatedGame),
            });
            setGame(updatedGame);
        } catch (error) {
            console.error("Error saving game:", error);
        } finally {
            setSaving(false);
        }
    };

    const addRound = () => {
        const newRound: Round = {
            id: uuidv4(),
            type: "BUZZER",
            question: "",
            points: 10,
            penalty: 0,
            allowRetry: true,
            options: ["", "", "", ""],
            correctAnswer: "",
            listAnswers: [],
            clues: [],
            pointsDecrement: 0,
        };
        setEditingRound(newRound);
        setShowRoundModal(true);
    };

    const editRound = (round: Round) => {
        setEditingRound({ ...round });
        setShowRoundModal(true);
    };

    const saveRound = async (round: Round) => {
        if (!game) return;

        const existingIndex = game.rounds.findIndex((r) => r.id === round.id);
        const updatedRounds =
            existingIndex >= 0
                ? game.rounds.map((r, i) => (i === existingIndex ? round : r))
                : [...game.rounds, round];

        const updatedGame = { ...game, rounds: updatedRounds };
        await saveGame(updatedGame);
        setShowRoundModal(false);
        setEditingRound(null);
    };

    const deleteRound = async (roundId: string) => {
        if (!game) return;
        if (!confirm("Eliminare questo round?")) return;

        const updatedGame = {
            ...game,
            rounds: game.rounds.filter((r) => r.id !== roundId),
        };
        await saveGame(updatedGame);
    };

    const moveRound = async (index: number, direction: "up" | "down") => {
        if (!game) return;
        const newIndex = direction === "up" ? index - 1 : index + 1;
        if (newIndex < 0 || newIndex >= game.rounds.length) return;

        const newRounds = [...game.rounds];
        [newRounds[index], newRounds[newIndex]] = [newRounds[newIndex], newRounds[index]];
        await saveGame({ ...game, rounds: newRounds });
    };

    const uploadMedia = async (file: File): Promise<{ url: string; mediaType: string } | null> => {
        const formData = new FormData();
        formData.append("file", file);

        try {
            const res = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });
            if (!res.ok) throw new Error("Upload failed");
            return await res.json();
        } catch (error) {
            console.error("Error uploading:", error);
            return null;
        }
    };

    if (loading) return <p className="p-6 text-muted">Caricamento…</p>;
    if (!game) return null;

    return (
        <div className="mx-auto max-w-5xl p-6">
            <header className="mb-8 flex flex-wrap items-center gap-4">
                <button onClick={() => router.push("/admin")} className="btn btn-outline">Torna ai quiz</button>
                <div className="flex-1">
                    <h1 className="text-3xl font-extrabold">{game.name}</h1>
                    <p className="text-muted">{game.rounds.length} round</p>
                </div>
                {saving && <span className="text-muted">Salvo…</span>}
                <button onClick={addRound} className="btn btn-primary">Aggiungi round</button>
            </header>

            {game.rounds.length === 0 ? (
                <p className="card py-12 text-center text-muted">Il quiz è vuoto. Aggiungi il primo round.</p>
            ) : (
                <ol className="flex flex-col gap-3">
                    {game.rounds.map((round, index) => (
                        <RoundRow
                            key={round.id}
                            round={round}
                            index={index}
                            total={game.rounds.length}
                            onMove={(direction) => moveRound(index, direction)}
                            onEdit={() => editRound(round)}
                            onDelete={() => deleteRound(round.id)}
                        />
                    ))}
                </ol>
            )}

            {showRoundModal && editingRound && (
                <RoundEditModal
                    round={editingRound}
                    onSave={saveRound}
                    onCancel={() => {
                        setShowRoundModal(false);
                        setEditingRound(null);
                    }}
                    onUpload={uploadMedia}
                />
            )}
        </div>
    );
}
