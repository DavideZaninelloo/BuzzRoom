// The fields that only one kind of round has
import { Round } from "@/types/game";

export default function TypeFields({ formData, setFormData }: { formData: Round; setFormData: (round: Round) => void }) {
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

    const isClueReveal = formData.type === "CLUE_REVEAL";

    return (
        <>
            {/* MULTIPLE CHOICE */}
            {formData.type === "MULTIPLE_CHOICE" && (
                <div className="space-y-3 p-4 rounded-xl border border-border">
                    <label className="mb-1 block font-bold">Opzioni di Risposta</label>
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
                                className="input flex-1"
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
                <div className="space-y-3 p-4 rounded-xl border border-border">
                    <label className="mb-1 block font-bold">Risposta Corretta</label>
                    <div className="flex gap-6">
                        <label className="flex items-center gap-2 cursor-pointer p-3 rounded-lg border border-border hover:bg-surface-hover transition-colors">
                            <input
                                type="radio"
                                name="tfAnswer"
                                checked={formData.correctAnswer === "Vero"}
                                onChange={() => setFormData({ ...formData, correctAnswer: "Vero" })}
                                className="radio"
                            />
                            <span className="text-lg">Vero</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer p-3 rounded-lg border border-border hover:bg-surface-hover transition-colors">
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
                <div className="space-y-3 p-4 rounded-xl border border-border">
                    <div className="flex justify-between items-center">
                        <label className="mb-1 block font-bold">Lista Risposte (da indovinare)</label>
                        <button type="button" onClick={addListAnswer} className="btn btn-outline">+ Aggiungi</button>
                    </div>
                    {(formData.listAnswers || []).map((ans, i) => (
                        <div key={i} className="flex gap-2">
                            <span className="w-8 flex items-center justify-center text-muted font-mono">{i + 1}.</span>
                            <input
                                type="text"
                                className="input flex-1"
                                placeholder={`Risposta ${i + 1}`}
                                value={ans}
                                onChange={(e) => updateListAnswer(i, e.target.value)}
                            />
                            <button
                                type="button"
                                onClick={() => removeListAnswer(i)}
                                className="btn btn-danger px-2"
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
                <div className="space-y-3 p-4 rounded-xl border border-warning">
                    <div className="flex justify-between items-center">
                        <label className="mb-1 block font-bold">Indizi (rivelati uno alla volta)</label>
                        <button type="button" onClick={addClue} className="btn btn-outline">+ Aggiungi Indizio</button>
                    </div>
                    {(formData.clues || []).map((clue, i) => (
                        <div key={i} className="flex gap-2">
                            <span className="w-8 flex items-center justify-center text-muted font-mono">{i + 1}.</span>
                            <input
                                type="text"
                                className="input flex-1"
                                placeholder={`Indizio ${i + 1}`}
                                value={clue}
                                onChange={(e) => updateClue(i, e.target.value)}
                            />
                            <button
                                type="button"
                                onClick={() => removeClue(i)}
                                className="btn btn-danger px-2"
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                    {(!formData.clues || formData.clues.length === 0) && (
                        <p className="text-sm text-muted-foreground italic">Nessun indizio aggiunto.</p>
                    )}
                    <div className="pt-2 border-t border-border">
                        <label className="mb-1 block font-bold">Decremento punti per indizio</label>
                        <input
                            type="number"
                            className="input w-32"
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
        </>
    );
}
