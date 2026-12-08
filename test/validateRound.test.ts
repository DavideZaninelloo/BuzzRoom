import { describe, expect, it } from "vitest";
import { validateRound } from "../app/admin/game/[id]/validateRound";
import type { Round } from "../types/game";

const round = (extra: Partial<Round>): Round => ({ id: "r", type: "BUZZER", question: "Q", points: 10, penalty: 0, allowRetry: true, ...extra });

describe("round editor validation", () => {
    it("accepts a complete round", () => {
        expect(validateRound(round({}))).toBeNull();
    });

    it("names what is missing", () => {
        expect(validateRound(round({ question: " " }))).toBe("Inserisci una domanda");
        expect(validateRound(round({ type: "IMAGE_SLIDE", question: "" }))).toBe("Carica un'immagine per la slide");
        expect(validateRound(round({ type: "MULTIPLE_CHOICE", options: ["a", "b"], correctAnswer: "z" }))).toBe("Seleziona la risposta corretta");
        expect(validateRound(round({ type: "CLUE_REVEAL", clues: [""] }))).toBe("Inserisci almeno un indizio");
        expect(validateRound(round({ type: "LIST_GUESSING", listAnswers: [] }))).toBe("Inserisci almeno una risposta nella lista");
    });
});
