import Scoreboard from "@/components/Scoreboard";
import { Team } from "@/types/game";

export default function ScorePanel({ roomId, teams, highlightTeamId }: { roomId: string; teams: Team[]; highlightTeamId?: string }) {
    const adjust = (teamId: string, points: number) => {
        fetch(`/api/rooms/${roomId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "UPDATE_SCORE", teamId, points }),
        });
    };
    const buttonClass = "h-8 w-8 rounded-lg border border-border text-lg font-bold hover:bg-surface-hover";

    return (
        <aside className="card flex h-fit flex-col gap-4">
            <h2 className="font-extrabold">Classifica</h2>
            {teams.length === 0 ? (
                <p className="text-muted">Ancora nessuna squadra.</p>
            ) : (
                <>
                    <Scoreboard teams={teams} highlightTeamId={highlightTeamId} />
                    <div className="flex flex-col gap-2 border-t border-border pt-4">
                        <p className="text-sm font-bold text-muted">Correggi i punti</p>
                        {teams.map((team) => (
                            <div key={team.id} className="flex items-center gap-2">
                                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: team.color }} />
                                <span className="flex-1 truncate">{team.name}</span>
                                <button
                                    aria-label={`Togli 1 punto a ${team.name}`}
                                    onClick={() => {
                                        if (confirm(`Togliere 1 punto a ${team.name}?`)) adjust(team.id, -1);
                                    }}
                                    className={buttonClass}
                                >
                                    -
                                </button>
                                <button aria-label={`Aggiungi 1 punto a ${team.name}`} onClick={() => adjust(team.id, 1)} className={buttonClass}>+</button>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </aside>
    );
}
