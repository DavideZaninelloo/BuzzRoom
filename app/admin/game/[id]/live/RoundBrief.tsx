// What only the Master sees about the current round
import { ROUND_NAMES } from "@/lib/roundNames";
import { Round } from "@/types/game";

interface RoundBriefProps {
    round: Round;
    number: number;
    total: number;
    mediaRevealed: boolean;
}

export default function RoundBrief({ round, number, total, mediaRevealed }: RoundBriefProps) {
    const isSlide = round.type === "IMAGE_SLIDE";
    const isClue = round.type === "CLUE_REVEAL";

    return (
        <section className="card flex flex-col gap-3">
            <p className="font-bold text-muted">Round {number} di {total} · {ROUND_NAMES[round.type]}</p>

            {isSlide ? (
                <>
                    {round.mediaUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={round.mediaUrl} alt="" className="max-h-40 w-full rounded-lg bg-background object-contain" />
                    )}
                    {round.caption && <p className="text-muted">{round.caption}</p>}
                </>
            ) : (
                <>
                    {isClue && <p className="text-sm font-bold text-warning">Risposta nascosta, la vedi solo tu</p>}
                    <p className="text-2xl font-extrabold leading-snug">{round.question}</p>
                    <p className="text-sm text-muted">
                        {round.points} punti
                        {isClue && (round.pointsDecrement ?? 0) > 0 && ` · -${round.pointsDecrement} per indizio`}
                        {round.penalty > 0 && ` · -${round.penalty} se sbagliata`}
                        {round.mediaUrl && !isClue && ` · allegato ${mediaRevealed ? "mostrato" : "nascosto"}`}
                    </p>
                </>
            )}

            {!isSlide && round.type === "MULTIPLE_CHOICE" && round.options && (
                <ul className="grid grid-cols-2 gap-2">
                    {round.options.filter(Boolean).map((option, index) => (
                        <li key={index} className={`rounded-lg px-3 py-2 ${option === round.correctAnswer ? "bg-secondary font-bold text-[#0d1f13]" : "bg-background text-muted"}`}>
                            {"ABCD"[index]} · {option}
                        </li>
                    ))}
                </ul>
            )}

            {!isSlide && !isClue && round.correctAnswer && <p>Risposta corretta: <strong>{round.correctAnswer}</strong></p>}
        </section>
    );
}
