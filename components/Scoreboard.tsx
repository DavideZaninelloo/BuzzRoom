"use client";

import { Team } from "@/types/game";
import { teamStyle } from "@/lib/teamColors";

interface ScoreboardProps {
    teams: Team[];
    highlightTeamId?: string;
    compact?: boolean;
}

export default function Scoreboard({ teams, highlightTeamId, compact = false }: ScoreboardProps) {
    const sorted = [...teams].sort((a, b) => b.score - a.score);

    if (compact) {
        return (
            <ul className="no-scrollbar flex gap-4 overflow-x-auto rounded-xl bg-background px-4 py-2 text-foreground">
                {sorted.map((team) => (
                    <li key={team.id} className={`flex shrink-0 items-center gap-2 text-sm ${team.id === highlightTeamId ? "font-extrabold" : "text-muted"}`}>
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: team.color }} />
                        <span className="max-w-[9rem] truncate">{team.name}</span>
                        <span className="tabular-nums">{team.score}</span>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <ol className="flex flex-col gap-2 text-left">
            {sorted.map((team, index) => {
                const active = team.id === highlightTeamId;
                return (
                    <li
                        key={team.id}
                        style={teamStyle(team.color)}
                        className={`flex items-center gap-3 rounded-xl bg-(--team) px-4 py-3 text-(--ink) animate-fade-in ${active ? "ring-4 ring-foreground" : ""} ${highlightTeamId && !active ? "opacity-50" : ""}`}
                    >
                        <span className="w-5 text-lg font-bold tabular-nums">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-xl font-extrabold">{team.name}</span>
                        <span className="text-2xl font-extrabold tabular-nums">{team.score}</span>
                    </li>
                );
            })}
        </ol>
    );
}
