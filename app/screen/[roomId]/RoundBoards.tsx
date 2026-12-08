// What the TV shows under the question, one board per round type
import { Round } from "@/types/game";

export function OptionsBoard({ round }: { round: Round }) {
    const isTrueFalse = round.type === "TRUE_FALSE";
    const options = isTrueFalse ? ["Vero", "Falso"] : (round.options ?? []).filter(Boolean);
    return (
        <ul className="grid grid-cols-2 gap-4">
            {options.map((option, index) => (
                <li key={index} className="flex items-center gap-5 rounded-2xl bg-foreground px-6 py-6 text-left text-3xl font-extrabold text-background">
                    {!isTrueFalse && <span aria-hidden="true" className="text-background/60">{"ABCD"[index]}</span>}
                    {option}
                </li>
            ))}
        </ul>
    );
}

export function HiddenList({ items, revealed }: { items: string[]; revealed: number[] }) {
    return (
        <ol className="flex flex-col gap-2 text-left">
            {items.map((item, index) => {
                const shown = revealed.includes(index);
                return (
                    <li key={index} className={`flex items-center gap-5 rounded-xl px-6 py-3 text-2xl font-extrabold ${shown ? "animate-fade-in bg-foreground text-background" : "border-2 border-dashed border-border text-muted"}`}>
                        <span className="w-8 tabular-nums">{index + 1}</span>
                        {shown ? item : <span className="sr-only">Nascosta</span>}
                    </li>
                );
            })}
        </ol>
    );
}
