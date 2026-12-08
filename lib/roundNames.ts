import type { RoundType } from "../types/game";

export const ROUND_NAMES: Record<RoundType, string> = {
    BUZZER: "Buzzer",
    MULTIPLE_CHOICE: "Scelta multipla",
    TRUE_FALSE: "Vero o falso",
    LIST_GUESSING: "Indovina la lista",
    CLUE_REVEAL: "Indizi",
    IMAGE_SLIDE: "Immagine",
};
