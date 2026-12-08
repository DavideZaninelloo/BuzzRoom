import { Round } from "@/types/game";

interface AnswerPadProps {
    round: Round;
    isReady: boolean;
    hasAnswered: boolean;
    isDisabled: boolean;
    onAnswer: (answer: string) => void;
}

export default function AnswerPad({ round, isReady, hasAnswered, isDisabled, onAnswer }: AnswerPadProps) {
    const isTrueFalse = round.type === "TRUE_FALSE";
    const options = isTrueFalse ? ["Vero", "Falso"] : (round.options ?? []).filter(Boolean);

    return (
        <div className="flex w-full flex-col gap-3">
            <p role="status" className="min-h-6 text-center font-bold">
                {hasAnswered ? "Risposta inviata" : isReady ? "" : "Le risposte si stanno aprendo…"}
            </p>
            {options.map((option, index) => (
                <button
                    key={index}
                    onClick={() => onAnswer(option)}
                    disabled={isDisabled}
                    className={`flex w-full items-center gap-4 rounded-2xl bg-(--ink) px-5 text-left font-extrabold text-(--team) transition-transform active:scale-[0.98] disabled:opacity-40 ${isTrueFalse ? "py-8 text-3xl" : "py-4 text-xl"}`}
                >
                    {!isTrueFalse && <span aria-hidden="true">{"ABCD"[index]}</span>}
                    {option}
                </button>
            ))}
        </div>
    );
}
