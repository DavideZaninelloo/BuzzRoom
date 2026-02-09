"use client";

import { Team } from "@/types/game";

interface ScoreboardProps {
    teams: Team[];
    highlightTeamId?: string;
    compact?: boolean;
}

export default function Scoreboard({ teams, highlightTeamId, compact = false }: ScoreboardProps) {
    // Sort teams by score (descending)
    const sortedTeams = [...teams].sort((a, b) => b.score - a.score);

    if (compact) {
        // Compact View (for mobile players)
        return (
            <div className="flex gap-2 pb-2 overflow-x-auto no-scrollbar snap-x">
                {sortedTeams.map((team, index) => (
                    <div
                        key={team.id}
                        className={`
              flex-shrink-0 snap-center min-w-[120px] p-3 rounded-xl border bg-card/50 backdrop-blur-sm
              flex flex-col items-center justify-center gap-1 transition-all duration-300
              ${team.id === highlightTeamId
                                ? "border-primary ring-1 ring-primary/50 shadow-[0_0_15px_rgba(99,102,241,0.3)] bg-primary/10 scale-105"
                                : "border-border/50 opacity-80"}
            `}
                    >
                        <div
                            className="w-8 h-1 rounded-full mb-1"
                            style={{ backgroundColor: team.color }}
                        />
                        <span className="font-bold text-sm truncate max-w-full px-1">{team.name}</span>
                        <span className="font-mono text-xl font-bold tracking-tight">{team.score}</span>
                    </div>
                ))}
            </div>
        );
    }

    // Full View (for big screen / sidebar)
    return (
        <div className="scoreboard flex flex-col gap-2">
            {sortedTeams.map((team, index) => (
                <div
                    key={team.id}
                    className={`
            scoreboard-item animate-fade-in relative overflow-hidden group
            ${team.id === highlightTeamId ? "highlight shadow-lg z-10 scale-[1.02]" : "hover:border-white/10"}
          `}
                    style={{
                        animationDelay: `${index * 50}ms`,
                        borderColor: team.id === highlightTeamId ? team.color : undefined
                    }}
                >
                    {/* Background Highlight for active team */}
                    {team.id === highlightTeamId && (
                        <div
                            className="absolute inset-0 opacity-10 pointer-events-none"
                            style={{ backgroundColor: team.color }}
                        />
                    )}

                    <div className="flex items-center gap-4 relative z-10">
                        {/* Rank Badge */}
                        <div className={`
              w-8 h-8 flex items-center justify-center rounded-full font-bold text-sm
              ${index === 0 ? "bg-yellow-500/20 text-yellow-500 ring-1 ring-yellow-500/50" :
                                index === 1 ? "bg-slate-400/20 text-slate-400 ring-1 ring-slate-400/50" :
                                    index === 2 ? "bg-orange-700/20 text-orange-600 ring-1 ring-orange-700/50" :
                                        "bg-white/5 text-muted-foreground"}
            `}>
                            {index + 1}
                        </div>

                        {/* Team Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                                <div
                                    className="w-2 h-2 rounded-full shadow-[0_0_8px_currentColor]"
                                    style={{ color: team.color, backgroundColor: team.color }}
                                />
                                <h3 className="font-bold text-lg leading-none truncate">{team.name}</h3>
                            </div>
                        </div>

                        {/* Score */}
                        <div
                            className="font-mono font-black text-2xl tracking-tighter"
                            style={{ color: team.id === highlightTeamId ? team.color : 'var(--foreground)' }}
                        >
                            {team.score}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
