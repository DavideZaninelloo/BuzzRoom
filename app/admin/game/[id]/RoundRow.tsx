import { Round } from "@/types/game";
import { ROUND_NAMES } from "@/lib/roundNames";

interface RoundRowProps {
    round: Round;
    index: number;
    total: number;
    onMove: (direction: "up" | "down") => void;
    onEdit: () => void;
    onDelete: () => void;
}

export default function RoundRow({ round, index, total, onMove, onEdit, onDelete }: RoundRowProps) {
    const isSlide = round.type === "IMAGE_SLIDE";
    const title = isSlide ? round.caption || "Immagine"
        : round.type === "CLUE_REVEAL" ? `Risposta: ${round.question || "(vuota)"}`
            : round.question || "(domanda vuota)";
    const details = [
        ROUND_NAMES[round.type],
        !isSlide && `${round.points} punti`,
        round.type === "CLUE_REVEAL" && round.clues?.length && `${round.clues.length} indizi`,
        round.penalty > 0 && `-${round.penalty} se sbagliata`,
        round.penaltyOnTimeout && "penalità a tempo scaduto",
        round.mediaUrl && `allegato ${round.mediaType}`,
        round.allowRetry && !isSlide && "si può riprovare",
    ].filter(Boolean);

    return (
        <li className="card flex flex-wrap items-center gap-4">
            <span className="w-8 text-2xl font-extrabold tabular-nums text-muted">{index + 1}</span>
            <div className="min-w-0 flex-1">
                <p className="font-bold">{title}</p>
                <p className="text-sm text-muted">{details.join(" · ")}</p>
            </div>
            <div className="flex gap-2">
                <button aria-label="Sposta su" onClick={() => onMove("up")} disabled={index === 0} className="btn btn-outline px-3">↑</button>
                <button aria-label="Sposta giù" onClick={() => onMove("down")} disabled={index === total - 1} className="btn btn-outline px-3">↓</button>
                <button onClick={onEdit} className="btn btn-outline">Modifica</button>
                <button onClick={onDelete} className="btn btn-outline text-danger">Elimina</button>
            </div>
        </li>
    );
}
