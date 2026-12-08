// Small sketch of what the TV will show
import { Round } from "@/types/game";
import { ROUND_NAMES } from "@/lib/roundNames";

export default function RoundPreview({ formData }: { formData: Round }) {
    const isImageSlide = formData.type === "IMAGE_SLIDE";
    const isClueReveal = formData.type === "CLUE_REVEAL";

    return (
        <div className="hidden lg:flex w-[400px] h-[90vh] card overflow-hidden flex-col">
            <div className="p-4 border-b border-border">
                <h3 className="font-bold text-center text-muted-foreground uppercase tracking-widest text-sm">
                    Anteprima TV
                </h3>
            </div>
            <div className="flex-1 bg-black/50 p-4 overflow-y-auto flex items-center justify-center relative">
                {/* Simulated Screen */}
                <div className="w-full aspect-video bg-background rounded-lg overflow-hidden border border-border relative flex flex-col">
                    {/* Header */}
                    <div className="bg-surface p-2 flex justify-between items-center text-[8px] text-muted border-b border-border">
                        <span>Round 1</span>
                        <span>{ROUND_NAMES[formData.type]}</span>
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
                                            <p className="text-[8px] text-foreground">{formData.caption}</p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-muted">
                                                                        <p className="text-[8px]">Carica un&apos;immagine</p>
                                    {formData.caption && <p className="text-[8px] mt-1 italic">{formData.caption}</p>}
                                </div>
                            )
                        ) : (
                            <>
                                {formData.mediaUrl && !isImageSlide && (
                                    <div className="mb-2 w-full h-24 rounded flex items-center justify-center text-xs text-muted-foreground">
                                        [Media: {formData.mediaType}]
                                    </div>
                                )}

                                <p className="text-sm font-bold text-foreground mb-4 line-clamp-3">
                                    {isClueReveal
                                        ? "Risposta nascosta"
                                        : (formData.question || "Inserisci la domanda...")}
                                </p>

                                {/* Preview: Multiple Choice */}
                                {formData.type === "MULTIPLE_CHOICE" && (
                                    <div className="grid grid-cols-2 gap-1 w-full">
                                        {(formData.options || ["A", "B", "C", "D"]).map((opt, i) => (
                                            <div
                                                key={i}
                                                className={`p-1 text-[8px] rounded border text-center truncate ${opt === formData.correctAnswer ? 'border-green-500 bg-green-500/10' : 'border-border bg-surface'}`}
                                            >
                                                {opt || `Opzione ${i + 1}`}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Preview: True/False */}
                                {formData.type === "TRUE_FALSE" && (
                                    <div className="flex gap-2 w-full justify-center">
                                        <div className={`flex-1 p-2 rounded border text-center text-[10px] font-bold ${formData.correctAnswer === "Vero" ? 'border-green-500 bg-green-500/20 text-green-400' : 'border-border bg-surface text-muted'}`}>
                                            VERO
                                        </div>
                                        <div className={`flex-1 p-2 rounded border text-center text-[10px] font-bold ${formData.correctAnswer === "Falso" ? 'border-red-500 bg-red-500/20 text-red-400' : 'border-border bg-surface text-muted'}`}>
                                            FALSO
                                        </div>
                                    </div>
                                )}

                                {/* Preview: List */}
                                {formData.type === "LIST_GUESSING" && (
                                    <div className="w-full flex flex-col gap-1">
                                        {(formData.listAnswers || ["Risposta 1"]).slice(0, 5).map((ans, i) => (
                                            <div key={i} className="w-full p-1 bg-surface rounded border border-border flex text-[8px]">
                                                <span className="w-4 text-center bg-border mr-2">{i + 1}</span>
                                                <span className="text-foreground">{ans || "..."}</span>
                                            </div>
                                        ))}
                                        {(formData.listAnswers?.length || 0) > 5 && (
                                            <div className="text-[8px] text-muted">... altri {formData.listAnswers!.length - 5}</div>
                                        )}
                                    </div>
                                )}

                                {/* Preview: CLUE_REVEAL */}
                                {isClueReveal && (
                                    <div className="w-full flex flex-col gap-1">
                                        <div className="w-full p-1 bg-amber-900/40 rounded border border-amber-700/50 text-[8px] text-amber-300 text-center mb-1">
                                            {formData.clues?.length || 0} indizi
                                        </div>
                                        {(formData.clues || []).slice(0, 4).map((clue, i) => (
                                            <div key={i} className="w-full p-1 bg-surface rounded border border-border flex text-[8px]">
                                                <span className="w-4 text-center bg-amber-800/50 mr-2">{i + 1}</span>
                                                <span className="text-foreground">{clue || "..."}</span>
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
    );
}
