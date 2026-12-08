import { Round } from "@/types/game";

// Returns what is missing before the round can be saved, or null
export function validateRound(round: Round): string | null {
    const filled = (values?: string[]) => values?.filter((value) => value.trim()) ?? [];

    switch (round.type) {
        case "IMAGE_SLIDE":
            return round.mediaUrl ? null : "Carica un'immagine per la slide";
        case "CLUE_REVEAL":
            if (!round.question.trim()) return "Inserisci la risposta nascosta";
            return filled(round.clues).length ? null : "Inserisci almeno un indizio";
    }

    if (!round.question.trim()) return "Inserisci una domanda";

    if (round.type === "MULTIPLE_CHOICE") {
        const options = filled(round.options);
        if (options.length < 2) return "Inserisci almeno 2 opzioni di risposta";
        if (!round.correctAnswer || !options.includes(round.correctAnswer)) return "Seleziona la risposta corretta";
    }
    if (round.type === "TRUE_FALSE" && !round.correctAnswer) return "Seleziona Vero o Falso";
    if (round.type === "LIST_GUESSING" && !filled(round.listAnswers).length) return "Inserisci almeno una risposta nella lista";

    return null;
}
