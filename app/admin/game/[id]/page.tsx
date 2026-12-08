"use client";

import { useState, useEffect, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import { Game, Round, RoundType } from "@/types/game";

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
                                            {round.type === "IMAGE_SLIDE"
                                                ? (round.caption || "Slide Immagine")
                                                : round.type === "CLUE_REVEAL"
                                                    ? `Risposta: ${round.question || "(Vuota)"}`
                                                    : (round.question || "(Domanda vuota)")}
                                        </p>
                                        <div className="flex gap-4 text-sm text-muted mt-1 flex-wrap">
                                            <span className="bg-primary/20 text-primary px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider">
                                                {round.type.replace(/_/g, " ")}
                                            </span>
                                            {round.type !== "IMAGE_SLIDE" && <span>🎯 {round.points} pt</span>}
                                            {round.type === "CLUE_REVEAL" && round.clues && round.clues.length > 0 && (
                                                <span>💡 {round.clues.length} indizi</span>
                                            )}
                                            {round.penalty > 0 && <span>⚠️ -{round.penalty} pt</span>}
                                            {round.penaltyOnTimeout && <span>⏱️⚠️</span>}
                                            {round.mediaUrl && (
                                                <span>📎 {round.mediaType}</span>
                                            )}
                                            {round.allowRetry && round.type !== "IMAGE_SLIDE" && <span>🔄 Retry</span>}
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

    // Helper to update options
    const updateOption = (index: number, value: string) => {
        const newOptions = [...(formData.options || ["", "", "", ""])];
        newOptions[index] = value;
        setFormData({ ...formData, options: newOptions });
    };

    // Helper to add list answer
    const addListAnswer = () => {
        setFormData({
            ...formData,
            listAnswers: [...(formData.listAnswers || []), ""],
        });
    };

    // Helper to update list answer
    const updateListAnswer = (index: number, value: string) => {
        const newAnswers = [...(formData.listAnswers || [])];
        newAnswers[index] = value;
        setFormData({ ...formData, listAnswers: newAnswers });
    };

    // Helper to remove list answer
    const removeListAnswer = (index: number) => {
        const newAnswers = [...(formData.listAnswers || [])];
        newAnswers.splice(index, 1);
        setFormData({ ...formData, listAnswers: newAnswers });
    };

    // Helpers for CLUE_REVEAL clues
    const addClue = () => {
        setFormData({ ...formData, clues: [...(formData.clues || []), ""] });
    };

    const updateClue = (index: number, value: string) => {
        const newClues = [...(formData.clues || [])];
        newClues[index] = value;
        setFormData({ ...formData, clues: newClues });
    };

    const removeClue = (index: number) => {
        const newClues = [...(formData.clues || [])];
        newClues.splice(index, 1);
        setFormData({ ...formData, clues: newClues });
    };

    const isImageSlide = formData.type === "IMAGE_SLIDE";
    const isClueReveal = formData.type === "CLUE_REVEAL";

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-hidden">
            <div className="flex gap-6 max-h-[90vh] w-full max-w-6xl">
                <div className="card flex-1 animate-fade-in overflow-y-auto section-bg border-white/10 shadow-2xl">
                    <h2 className="text-2xl font-bold mb-6">
                        {round.question ? "Modifica" : "Nuovo"} Round
                    </h2>

                    <div className="flex flex-col gap-6">
                        {/* Type Selection */}
                        <div>
                            <label className="label">Tipo di Round</label>
                            <select
                                className="input bg-black/40"
                                value={formData.type}
                                onChange={(e) => setFormData({ ...formData, type: e.target.value as RoundType })}
                            >
                                <option value="BUZZER">Buzzer (Domanda Aperta)</option>
                                <option value="MULTIPLE_CHOICE">Risposta Multipla</option>
                                <option value="TRUE_FALSE">Vero o Falso</option>
                                <option value="LIST_GUESSING">List Guessing (Indovina la lista)</option>
                                <option value="IMAGE_SLIDE">Slide Immagine (Intermezzo)</option>
                                <option value="CLUE_REVEAL">Indizi Progressivi (Clue Reveal)</option>
                            </select>
                            {isImageSlide && (
                                <p className="text-xs text-muted-foreground mt-1">
                                    La diapositiva sarà mostrata a schermo intero. Il Master clicca &quot;Prossimo Round&quot; per continuare.
                                </p>
                            )}
                            {isClueReveal && (
                                <p className="text-xs text-muted-foreground mt-1">
                                    Inserisci la risposta nascosta e una lista di indizi. Il Master li rivela uno alla volta mentre i giocatori buzzano.
                                </p>
                            )}
                        </div>

                        {/* Question — hidden for IMAGE_SLIDE, relabeled for CLUE_REVEAL */}
                        {!isImageSlide && (
                            <div>
                                <label className="label">
                                    {isClueReveal ? "Risposta nascosta (visibile solo al Master)" : "Domanda"}
                                </label>
                                <textarea
                                    className="input bg-black/20"
                                    rows={2}
                                    placeholder={isClueReveal ? "Es: Il Padrino" : "Inserisci la domanda..."}
                                    value={formData.question}
                                    onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                                />
                            </div>
                        )}

                        {/* IMAGE_SLIDE: caption field */}
                        {isImageSlide && (
                            <div>
                                <label className="label">Didascalia (opzionale)</label>
                                <input
                                    type="text"
                                    className="input bg-black/20"
                                    placeholder="Testo mostrato in sovrimpressione..."
                                    value={formData.caption ?? ""}
                                    onChange={(e) => setFormData({ ...formData, caption: e.target.value || undefined })}
                                />
                            </div>
                        )}

                        {/* Media Upload */}
                        <div>
                            <label className="label">
                                {isImageSlide ? "Immagine (obbligatoria)" : "Media (opzionale)"}
                            </label>
                            <div className="flex items-center gap-4">
                                <input
                                    type="file"
                                    accept={isImageSlide ? "image/*" : "audio/*,video/*,image/*"}
                                    onChange={handleFileChange}
                                    className="input flex-1 bg-black/20"
                                    disabled={uploading}
                                />
                                {uploading && <span className="text-muted">Caricando...</span>}
                            </div>
                            {formData.mediaUrl && (
                                <div className="mt-2 flex items-center gap-2">
                                    {isImageSlide && formData.mediaUrl && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={formData.mediaUrl} alt="Preview" className="h-16 rounded object-cover" />
                                    )}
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

                        {/* TYPE SPECIFIC FIELDS */}

                        {/* MULTIPLE CHOICE */}
                        {formData.type === "MULTIPLE_CHOICE" && (
                            <div className="space-y-3 p-4 bg-white/5 rounded-xl border border-white/10">
                                <label className="label">Opzioni di Risposta</label>
                                {(formData.options || ["", "", "", ""]).map((opt, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <input
                                            type="radio"
                                            name="correctAnswer"
                                            checked={formData.correctAnswer === opt && opt !== ""}
                                            onChange={() => setFormData({ ...formData, correctAnswer: opt })}
                                            disabled={!opt}
                                            className="radio"
                                        />
                                        <input
                                            type="text"
                                            className="input flex-1 bg-black/20"
                                            placeholder={`Opzione ${i + 1}`}
                                            value={opt}
                                            onChange={(e) => updateOption(i, e.target.value)}
                                        />
                                    </div>
                                ))}
                                <p className="text-xs text-muted-foreground">Seleziona il pallino accanto alla risposta corretta.</p>
                            </div>
                        )}

                        {/* TRUE / FALSE */}
                        {formData.type === "TRUE_FALSE" && (
                            <div className="space-y-3 p-4 bg-white/5 rounded-xl border border-white/10">
                                <label className="label">Risposta Corretta</label>
                                <div className="flex gap-6">
                                    <label className="flex items-center gap-2 cursor-pointer p-3 rounded-lg border border-white/5 hover:bg-white/5 transition-colors">
                                        <input
                                            type="radio"
                                            name="tfAnswer"
                                            checked={formData.correctAnswer === "Vero"}
                                            onChange={() => setFormData({ ...formData, correctAnswer: "Vero" })}
                                            className="radio"
                                        />
                                        <span className="text-lg">Vero</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer p-3 rounded-lg border border-white/5 hover:bg-white/5 transition-colors">
                                        <input
                                            type="radio"
                                            name="tfAnswer"
                                            checked={formData.correctAnswer === "Falso"}
                                            onChange={() => setFormData({ ...formData, correctAnswer: "Falso" })}
                                            className="radio"
                                        />
                                        <span className="text-lg">Falso</span>
                                    </label>
                                </div>
                            </div>
                        )}

                        {/* LIST GUESSING */}
                        {formData.type === "LIST_GUESSING" && (
                            <div className="space-y-3 p-4 bg-white/5 rounded-xl border border-white/10">
                                <div className="flex justify-between items-center">
                                    <label className="label">Lista Risposte (da indovinare)</label>
                                    <button type="button" onClick={addListAnswer} className="btn btn-sm btn-outline">+ Aggiungi</button>
                                </div>
                                {(formData.listAnswers || []).map((ans, i) => (
                                    <div key={i} className="flex gap-2">
                                        <span className="w-8 flex items-center justify-center text-muted font-mono">{i + 1}.</span>
                                        <input
                                            type="text"
                                            className="input flex-1 bg-black/20"
                                            placeholder={`Risposta ${i + 1}`}
                                            value={ans}
                                            onChange={(e) => updateListAnswer(i, e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeListAnswer(i)}
                                            className="btn btn-sm btn-danger px-2"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                ))}
                                {(!formData.listAnswers || formData.listAnswers.length === 0) && (
                                    <p className="text-sm text-muted-foreground italic">Nessuna risposta aggiunta.</p>
                                )}
                            </div>
                        )}

                        {/* CLUE REVEAL */}
                        {isClueReveal && (
                            <div className="space-y-3 p-4 bg-amber-500/5 rounded-xl border border-amber-500/20">
                                <div className="flex justify-between items-center">
                                    <label className="label">Indizi (rivelati uno alla volta)</label>
                                    <button type="button" onClick={addClue} className="btn btn-sm btn-outline">+ Aggiungi Indizio</button>
                                </div>
                                {(formData.clues || []).map((clue, i) => (
                                    <div key={i} className="flex gap-2">
                                        <span className="w-8 flex items-center justify-center text-muted font-mono">{i + 1}.</span>
                                        <input
                                            type="text"
                                            className="input flex-1 bg-black/20"
                                            placeholder={`Indizio ${i + 1}`}
                                            value={clue}
                                            onChange={(e) => updateClue(i, e.target.value)}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeClue(i)}
                                            className="btn btn-sm btn-danger px-2"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                ))}
                                {(!formData.clues || formData.clues.length === 0) && (
                                    <p className="text-sm text-muted-foreground italic">Nessun indizio aggiunto.</p>
                                )}
                                <div className="pt-2 border-t border-white/10">
                                    <label className="label">Decremento punti per indizio</label>
                                    <input
                                        type="number"
                                        className="input bg-black/20 w-32"
                                        min={0}
                                        value={formData.pointsDecrement ?? 0}
                                        onChange={(e) => setFormData({ ...formData, pointsDecrement: parseInt(e.target.value) || 0 })}
                                    />
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Ogni indizio rivelato riduce i punti assegnabili di questo valore (0 = nessun decremento).
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* COMMON SETTINGS — hidden for IMAGE_SLIDE */}
                        {!isImageSlide && (
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="label">Punti</label>
                                    <input
                                        type="number"
                                        className="input bg-black/20"
                                        min={0}
                                        value={formData.points}
                                        onChange={(e) => setFormData({ ...formData, points: parseInt(e.target.value) || 0 })}
                                    />
                                </div>
                                <div>
                                    <label className="label">Penalità</label>
                                    <input
                                        type="number"
                                        className="input bg-black/20"
                                        min={0}
                                        value={formData.penalty}
                                        onChange={(e) => setFormData({ ...formData, penalty: parseInt(e.target.value) || 0 })}
                                    />
                                </div>
                                <div>
                                    <label className="label">Timer (sec)</label>
                                    <input
                                        type="number"
                                        className="input bg-black/20"
                                        min={0}
                                        placeholder="∞"
                                        value={formData.timeLimit || ""}
                                        onChange={(e) => setFormData({ ...formData, timeLimit: parseInt(e.target.value) || undefined })}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Penalty on timeout — only when timer + penalty are set on BUZZER/CLUE_REVEAL */}
                        {!isImageSlide && (formData.penalty ?? 0) > 0 && (formData.timeLimit ?? 0) > 0 && (
                            <div className="flex items-center gap-3 p-3 bg-red-500/5 rounded-lg border border-red-500/20">
                                <input
                                    type="checkbox"
                                    id="penaltyOnTimeout"
                                    checked={formData.penaltyOnTimeout ?? false}
                                    onChange={(e) => setFormData({ ...formData, penaltyOnTimeout: e.target.checked })}
                                    className="w-5 h-5 bg-black/20"
                                />
                                <label htmlFor="penaltyOnTimeout" className="cursor-pointer text-sm">
                                    Applica penalità (-{formData.penalty} pt) a tutti i team se il tempo scade senza risposta
                                </label>
                            </div>
                        )}

                        {!isImageSlide && (
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    id="allowRetry"
                                    checked={formData.allowRetry}
                                    onChange={(e) => setFormData({ ...formData, allowRetry: e.target.checked })}
                                    className="w-5 h-5 bg-black/20"
                                />
                                <label htmlFor="allowRetry" className="cursor-pointer">
                                    {formData.type === "BUZZER" || isClueReveal ? "Consenti risposta ad altri team dopo errore" : "Consenti tentativi multipli"}
                                </label>
                            </div>
                        )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 mt-8 pt-4 border-t border-white/10">
                        <button onClick={onCancel} className="btn btn-outline flex-1">
                            Annulla
                        </button>
                        <button
                            onClick={() => {
                                // Validation — IMAGE_SLIDE only needs mediaUrl
                                if (isImageSlide) {
                                    if (!formData.mediaUrl) {
                                        alert("Carica un'immagine per la slide");
                                        return;
                                    }
                                    onSave({ ...formData, points: 0, penalty: 0, allowRetry: false });
                                    return;
                                }
                                if (!formData.question.trim()) {
                                    alert(isClueReveal ? "Inserisci la risposta nascosta" : "Inserisci una domanda");
                                    return;
                                }
                                if (formData.type === "MULTIPLE_CHOICE") {
                                    const validOptions = formData.options?.filter((o) => o.trim()) || [];
                                    if (validOptions.length < 2) {
                                        alert("Inserisci almeno 2 opzioni di risposta");
                                        return;
                                    }
                                    if (!formData.correctAnswer || !validOptions.includes(formData.correctAnswer)) {
                                        alert("Seleziona la risposta corretta");
                                        return;
                                    }
                                }
                                if (formData.type === "TRUE_FALSE") {
                                    if (!formData.correctAnswer) {
                                        alert("Seleziona Vero o Falso");
                                        return;
                                    }
                                }
                                if (formData.type === "LIST_GUESSING") {
                                    const validAnswers = formData.listAnswers?.filter((a) => a.trim()) || [];
                                    if (validAnswers.length === 0) {
                                        alert("Inserisci almeno una risposta nella lista");
                                        return;
                                    }
                                }
                                if (isClueReveal) {
                                    const validClues = formData.clues?.filter((c) => c.trim()) || [];
                                    if (validClues.length === 0) {
                                        alert("Inserisci almeno un indizio");
                                        return;
                                    }
                                }

                                onSave(formData);
                            }}
                            className="btn btn-primary flex-1"
                        >
                            Salva Round
                        </button>
                    </div>
                </div>

                {/* PREVIEW SIDEBAR */}
                <div className="hidden lg:block w-[400px] h-[90vh] card section-bg border-white/10 shadow-2xl overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-white/10 bg-black/20">
                        <h3 className="font-bold text-center text-muted-foreground uppercase tracking-widest text-sm">
                            Anteprima Live
                        </h3>
                    </div>
                    <div className="flex-1 bg-black/50 p-4 overflow-y-auto flex items-center justify-center relative">
                        {/* Simulated Screen */}
                        <div className="w-full aspect-video bg-[#1a1a1a] rounded-lg shadow-lg overflow-hidden border border-white/5 relative flex flex-col">
                            {/* Header */}
                            <div className="bg-[#2a2a2a] p-2 flex justify-between items-center text-[8px] text-gray-400 border-b border-white/5">
                                <span>Round 1</span>
                                <span>{formData.type.replace("_", " ")}</span>
                            </div>

                            {/* Content */}
                            <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
                                {/* Preview: IMAGE_SLIDE */}
                                {isImageSlide ? (
                                    formData.mediaUrl ? (
                                        <div className="relative w-full h-full">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={formData.mediaUrl} alt="" className="w-full h-full object-cover rounded" />
                                            {formData.caption && (
                                                <div className="absolute bottom-0 left-0 right-0 p-1 bg-black/70">
                                                    <p className="text-[8px] text-white">{formData.caption}</p>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center text-gray-500">
                                            <div className="text-3xl mb-1">🖼️</div>
                                            <p className="text-[8px]">Carica un&apos;immagine</p>
                                            {formData.caption && <p className="text-[8px] mt-1 italic">{formData.caption}</p>}
                                        </div>
                                    )
                                ) : (
                                    <>
                                        {formData.mediaUrl && !isImageSlide && (
                                            <div className="mb-2 w-full h-24 bg-black/40 rounded flex items-center justify-center text-xs text-muted-foreground">
                                                [Media: {formData.mediaType}]
                                            </div>
                                        )}

                                        <p className="text-sm font-bold text-white mb-4 line-clamp-3">
                                            {isClueReveal
                                                ? "🔒 Risposta nascosta"
                                                : (formData.question || "Inserisci la domanda...")}
                                        </p>

                                        {/* Preview: Multiple Choice */}
                                        {formData.type === "MULTIPLE_CHOICE" && (
                                            <div className="grid grid-cols-2 gap-1 w-full">
                                                {(formData.options || ["A", "B", "C", "D"]).map((opt, i) => (
                                                    <div
                                                        key={i}
                                                        className={`p-1 text-[8px] rounded border text-center truncate ${opt === formData.correctAnswer ? 'border-green-500 bg-green-500/10' : 'border-gray-700 bg-gray-800'}`}
                                                    >
                                                        {opt || `Opzione ${i + 1}`}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Preview: True/False */}
                                        {formData.type === "TRUE_FALSE" && (
                                            <div className="flex gap-2 w-full justify-center">
                                                <div className={`flex-1 p-2 rounded border text-center text-[10px] font-bold ${formData.correctAnswer === "Vero" ? 'border-green-500 bg-green-500/20 text-green-400' : 'border-gray-700 bg-gray-800 text-gray-500'}`}>
                                                    VERO
                                                </div>
                                                <div className={`flex-1 p-2 rounded border text-center text-[10px] font-bold ${formData.correctAnswer === "Falso" ? 'border-red-500 bg-red-500/20 text-red-400' : 'border-gray-700 bg-gray-800 text-gray-500'}`}>
                                                    FALSO
                                                </div>
                                            </div>
                                        )}

                                        {/* Preview: List */}
                                        {formData.type === "LIST_GUESSING" && (
                                            <div className="w-full flex flex-col gap-1">
                                                {(formData.listAnswers || ["Risposta 1"]).slice(0, 5).map((ans, i) => (
                                                    <div key={i} className="w-full p-1 bg-gray-800 rounded border border-gray-700 flex text-[8px]">
                                                        <span className="w-4 text-center bg-gray-700 mr-2">{i + 1}</span>
                                                        <span className="text-gray-300">{ans || "..."}</span>
                                                    </div>
                                                ))}
                                                {(formData.listAnswers?.length || 0) > 5 && (
                                                    <div className="text-[8px] text-gray-500">... altri {formData.listAnswers!.length - 5}</div>
                                                )}
                                            </div>
                                        )}

                                        {/* Preview: CLUE_REVEAL */}
                                        {isClueReveal && (
                                            <div className="w-full flex flex-col gap-1">
                                                <div className="w-full p-1 bg-amber-900/40 rounded border border-amber-700/50 text-[8px] text-amber-300 text-center mb-1">
                                                    💡 {formData.clues?.length || 0} indizi
                                                </div>
                                                {(formData.clues || []).slice(0, 4).map((clue, i) => (
                                                    <div key={i} className="w-full p-1 bg-gray-800 rounded border border-gray-700 flex text-[8px]">
                                                        <span className="w-4 text-center bg-amber-800/50 mr-2">{i + 1}</span>
                                                        <span className="text-gray-300">{clue || "..."}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
