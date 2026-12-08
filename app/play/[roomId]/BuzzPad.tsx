import { Team } from "@/types/game";

interface BuzzPadProps {
    canBuzz: boolean;
    isLocked: boolean;
    winner: Team | null;
    isMine: boolean;
    openLabel: string;
    waitLabel: string;
    onBuzz: () => void;
}

export default function BuzzPad({ canBuzz, isLocked, winner, isMine, openLabel, waitLabel, onBuzz }: BuzzPadProps) {
    const label = winner ? (isMine ? "Tocca a te!" : "Preso") : canBuzz ? openLabel : isLocked ? "Bloccata" : waitLabel;
    const solid = canBuzz || (winner !== null && isMine);

    return (
        <button
            onClick={canBuzz ? onBuzz : undefined}
            disabled={!canBuzz}
            className={`flex aspect-square w-full max-w-[min(20rem,42vh)] flex-col items-center justify-center gap-2 rounded-full border-4 border-(--ink) p-4 text-center transition-transform duration-75 active:scale-95 ${solid ? "bg-(--ink) text-(--team)" : "text-(--ink)"}`}
        >
            <span className={`font-extrabold leading-none ${canBuzz ? "text-6xl" : "text-4xl"}`}>{label}</span>
            {winner && !isMine && <span className="max-w-full truncate text-xl font-bold">{winner.name}</span>}
        </button>
    );
}
