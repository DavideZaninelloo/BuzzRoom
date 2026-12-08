import { teamStyle } from "@/lib/teamColors";
import { Team } from "@/types/game";

const rowClass = (shown: boolean) => `flex flex-wrap items-center gap-3 rounded-lg border p-3 ${shown ? "border-secondary" : "border-border"}`;

interface ListControlsProps {
    answers: string[];
    revealed: number[];
    teams: Team[];
    onReveal: (index: number, teamId: string) => void;
}

export function ListControls({ answers, revealed, teams, onReveal }: ListControlsProps) {
    return (
        <>
            <p className="text-sm text-muted">Tocca la squadra che ha indovinato: la risposta si svela e prende i punti.</p>
            <ol className="flex flex-col gap-2">
                {answers.map((answer, index) => {
                    const shown = revealed.includes(index);
                    return (
                        <li key={index} className={rowClass(shown)}>
                            <span className="w-6 font-bold tabular-nums">{index + 1}</span>
                            <span className="flex-1 font-bold">{answer}</span>
                            {shown ? (
                                <span className="text-sm text-secondary">Svelata</span>
                            ) : (
                                teams.map((team) => (
                                    <button key={team.id} onClick={() => onReveal(index, team.id)} style={teamStyle(team.color)} className="rounded-lg bg-(--team) px-3 py-1.5 text-sm font-bold text-(--ink)">
                                        {team.name}
                                    </button>
                                ))
                            )}
                        </li>
                    );
                })}
            </ol>
        </>
    );
}

interface ClueControlsProps {
    clues: string[];
    revealed: number[];
    points: number;
    onReveal: (index: number) => void;
}

export function ClueControls({ clues, revealed, points, onReveal }: ClueControlsProps) {
    return (
        <>
            <p className="font-bold">Ora vale {points} punti</p>
            <ol className="flex flex-col gap-2">
                {clues.map((clue, index) => {
                    const shown = revealed.includes(index);
                    return (
                        <li key={index} className={rowClass(shown)}>
                            <span className="w-6 font-bold tabular-nums">{index + 1}</span>
                            <span className="flex-1">{clue}</span>
                            {shown ? (
                                <span className="text-sm text-secondary">Rivelato</span>
                            ) : (
                                <button onClick={() => onReveal(index)} className="btn btn-outline px-3 py-1.5 text-sm">Rivela</button>
                            )}
                        </li>
                    );
                })}
            </ol>
        </>
    );
}
