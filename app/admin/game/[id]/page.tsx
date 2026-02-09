"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { Game, Round } from "@/types/game";

const TEAM_COLORS = [
    "#ef4444", // Red
    "#3b82f6", // Blue
    "#22c55e", // Green
    "#f59e0b", // Yellow
    "#8b5cf6", // Purple
    "#ec4899", // Pink
    "#06b6d4", // Cyan
    "#f97316", // Orange
];

export default function GameEditor({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const [game, setGame] = useState<Game | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editingRound, setEditingRound] = useState<Round | null>(null);
    const [showRoundModal, setShowRoundModal] = useState(false);

    useEffect(() => {
        fetchGame();
    }, [id]);

    const fetchGame = async () => {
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
    };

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
            id: crypto.randomUUID(),
            type: "BUZZER",
            question: "",
            points: 10,
            penalty: 0,
            allowRetry: true,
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

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <span className="text-muted">Caricamento...</span>
            </div>
        );
    }

    if (!game) return null;

    return (
        <div className="min-h-screen p-6">
            <div className="container">
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <button onClick={() => router.push("/admin")} className="btn btn-outline">
                        ← Indietro
                    </button>
                    <div className="flex-1">
                        <h1 className="text-3xl font-bold">{game.name}</h1>
                        <p className="text-muted">{game.rounds.length} round configurati</p>
                    </div>
                    {saving && <span className="text-muted">Salvando...</span>}
                </div>

                {/* Rounds List */}
                <div className="mb-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold">Rounds</h2>
                        <button onClick={addRound} className="btn btn-primary">
                            + Aggiungi Round
                        </button>
                    </div>

                    {game.rounds.length === 0 ? (
                        <div className="card text-center py-12">
                            <div className="text-4xl mb-4">🎯</div>
                            <p className="text-muted mb-4">Nessun round configurato</p>
                            <button onClick={addRound} className="btn btn-primary">
                                + Crea Primo Round
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {game.rounds.map((round, index) => (
                                <div key={round.id} className="card flex items-center gap-4">
                                    <div className="text-muted font-mono">#{index + 1}</div>
                                    <div className="flex-1">
                                        <p className="font-semibold">
                                            {round.question || "(Domanda vuota)"}
                                        </p>
                                        <div className="flex gap-4 text-sm text-muted mt-1">
                                            <span>🎯 {round.points} pt</span>
                                            {round.penalty > 0 && <span>⚠️ -{round.penalty} pt</span>}
                                            {round.mediaUrl && (
                                                <span>📎 {round.mediaType}</span>
                                            )}
                                            {round.allowRetry && <span>🔄 Retry</span>}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => moveRound(index, "up")}
                                            disabled={index === 0}
                                            className="btn btn-outline p-2"
                                        >
                                            ↑
                                        </button>
                                        <button
                                            onClick={() => moveRound(index, "down")}
                                            disabled={index === game.rounds.length - 1}
                                            className="btn btn-outline p-2"
                                        >
                                            ↓
                                        </button>
                                        <button onClick={() => editRound(round)} className="btn btn-outline">
                                            ✏️
                                        </button>
                                        <button
                                            onClick={() => deleteRound(round.id)}
                                            className="btn btn-danger"
                                        >
                                            🗑️
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Round Edit Modal */}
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
        </div>
    );
}

interface RoundEditModalProps {
    round: Round;
    onSave: (round: Round) => void;
    onCancel: () => void;
    onUpload: (file: File) => Promise<{ url: string; mediaType: string } | null>;
}

function RoundEditModal({ round, onSave, onCancel, onUpload }: RoundEditModalProps) {
    const [formData, setFormData] = useState<Round>(round);
    const [uploading, setUploading] = useState(false);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const result = await onUpload(file);
        if (result) {
            setFormData({
                ...formData,
                mediaUrl: result.url,
                mediaType: result.mediaType as "audio" | "video" | "image",
            });
        }
        setUploading(false);
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-auto">
            <div className="card w-full max-w-2xl animate-fade-in">
                <h2 className="text-2xl font-bold mb-6">
                    {round.question ? "Modifica" : "Nuovo"} Round
                </h2>

                <div className="flex flex-col gap-4">
                    {/* Question */}
                    <div>
                        <label className="label">Domanda</label>
                        <textarea
                            className="input"
                            rows={3}
                            placeholder="Inserisci la domanda..."
                            value={formData.question}
                            onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                        />
                    </div>

                    {/* Media Upload */}
                    <div>
                        <label className="label">Media (opzionale)</label>
                        <div className="flex items-center gap-4">
                            <input
                                type="file"
                                accept="audio/*,video/*,image/*"
                                onChange={handleFileChange}
                                className="input flex-1"
                                disabled={uploading}
                            />
                            {uploading && <span className="text-muted">Caricando...</span>}
                        </div>
                        {formData.mediaUrl && (
                            <div className="mt-2 flex items-center gap-2">
                                <span className="text-secondary">✓ Media caricato ({formData.mediaType})</span>
                                <button
                                    onClick={() => setFormData({ ...formData, mediaUrl: undefined, mediaType: undefined })}
                                    className="text-danger"
                                >
                                    Rimuovi
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Points and Penalty */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="label">Punti risposta corretta</label>
                            <input
                                type="number"
                                className="input"
                                min={0}
                                value={formData.points}
                                onChange={(e) => setFormData({ ...formData, points: parseInt(e.target.value) || 0 })}
                            />
                        </div>
                        <div>
                            <label className="label">Penalità risposta errata</label>
                            <input
                                type="number"
                                className="input"
                                min={0}
                                value={formData.penalty}
                                onChange={(e) => setFormData({ ...formData, penalty: parseInt(e.target.value) || 0 })}
                            />
                        </div>
                    </div>

                    {/* Allow Retry */}
                    <div className="flex items-center gap-3">
                        <input
                            type="checkbox"
                            id="allowRetry"
                            checked={formData.allowRetry}
                            onChange={(e) => setFormData({ ...formData, allowRetry: e.target.checked })}
                            className="w-5 h-5"
                        />
                        <label htmlFor="allowRetry" className="cursor-pointer">
                            Consenti risposta ad altri team dopo errore
                        </label>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 mt-6">
                    <button onClick={onCancel} className="btn btn-outline flex-1">
                        Annulla
                    </button>
                    <button
                        onClick={() => onSave(formData)}
                        className="btn btn-primary flex-1"
                        disabled={!formData.question.trim()}
                    >
                        Salva Round
                    </button>
                </div>
            </div>
        </div>
    );
}
