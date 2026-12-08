import { useState } from "react";
import { Round, RoundType } from "@/types/game";
import RoundPreview from "./RoundPreview";
import TypeFields from "./TypeFields";
import { validateRound } from "./validateRound";

interface RoundEditModalProps {
    round: Round;
    onSave: (round: Round) => void;
    onCancel: () => void;
    onUpload: (file: File) => Promise<{ url: string; mediaType: string } | null>;
}

export default function RoundEditModal({ round, onSave, onCancel, onUpload }: RoundEditModalProps) {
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

    const isImageSlide = formData.type === "IMAGE_SLIDE";
    const isClueReveal = formData.type === "CLUE_REVEAL";

    const save = () => {
        const problem = validateRound(formData);
        if (problem) {
            alert(problem);
            return;
        }
        onSave(isImageSlide ? { ...formData, points: 0, penalty: 0, allowRetry: false } : formData);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/80 p-4">
            <div className="flex max-h-[90vh] w-full max-w-6xl gap-6">
                <div className="card animate-fade-in flex-1 overflow-y-auto">
                    <h2 className="mb-6 text-2xl font-extrabold">{round.question ? "Modifica round" : "Nuovo round"}</h2>

                    <div className="flex flex-col gap-6">
                        {/* Type Selection */}
                        <div>
                            <label className="mb-1 block font-bold">Tipo di Round</label>
                            <select
                                className="input"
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
                                <label className="mb-1 block font-bold">
                                    {isClueReveal ? "Risposta nascosta (visibile solo al Master)" : "Domanda"}
                                </label>
                                <textarea
                                    className="input"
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
                                <label className="mb-1 block font-bold">Didascalia (opzionale)</label>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="Testo mostrato in sovrimpressione..."
                                    value={formData.caption ?? ""}
                                    onChange={(e) => setFormData({ ...formData, caption: e.target.value || undefined })}
                                />
                            </div>
                        )}

                        {/* Media Upload */}
                        <div>
                            <label className="mb-1 block font-bold">
                                {isImageSlide ? "Immagine (obbligatoria)" : "Media (opzionale)"}
                            </label>
                            <div className="flex items-center gap-4">
                                <input
                                    type="file"
                                    accept={isImageSlide ? "image/*" : "audio/*,video/*,image/*"}
                                    onChange={handleFileChange}
                                    className="input flex-1"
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

                        <TypeFields formData={formData} setFormData={setFormData} />

                        {/* COMMON SETTINGS — hidden for IMAGE_SLIDE */}
                        {!isImageSlide && (
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="mb-1 block font-bold">Punti</label>
                                    <input
                                        type="number"
                                        className="input"
                                        min={0}
                                        value={formData.points}
                                        onChange={(e) => setFormData({ ...formData, points: parseInt(e.target.value) || 0 })}
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold">Penalità</label>
                                    <input
                                        type="number"
                                        className="input"
                                        min={0}
                                        value={formData.penalty}
                                        onChange={(e) => setFormData({ ...formData, penalty: parseInt(e.target.value) || 0 })}
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold">Timer (sec)</label>
                                    <input
                                        type="number"
                                        className="input"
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
                            <div className="flex items-center gap-3 p-3 rounded-lg border border-danger">
                                <input
                                    type="checkbox"
                                    id="penaltyOnTimeout"
                                    checked={formData.penaltyOnTimeout ?? false}
                                    onChange={(e) => setFormData({ ...formData, penaltyOnTimeout: e.target.checked })}
                                    className="h-5 w-5"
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
                                    className="h-5 w-5"
                                />
                                <label htmlFor="allowRetry" className="cursor-pointer">
                                    {formData.type === "BUZZER" || isClueReveal ? "Consenti risposta ad altri team dopo errore" : "Consenti tentativi multipli"}
                                </label>
                            </div>
                        )}
                    </div>

                    <div className="mt-8 flex gap-3 border-t border-border pt-4">
                        <button onClick={onCancel} className="btn btn-outline flex-1">Annulla</button>
                        <button onClick={save} className="btn btn-primary flex-1">Salva round</button>
                    </div>
                </div>

                <RoundPreview formData={formData} />
            </div>
        </div>
    );
}
