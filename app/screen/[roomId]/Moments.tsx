// Full-screen moments: messages, image slides and the winner
import Scoreboard from "@/components/Scoreboard";
import { teamStyle } from "@/lib/teamColors";
import { Room, Round, Team } from "@/types/game";

export function ScreenMessage({ title, detail }: { title: string; detail?: string }) {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center">
            <h1 className="text-5xl font-extrabold">{title}</h1>
            {detail && <p className="max-w-xl text-xl text-muted">{detail}</p>}
        </main>
    );
}

export function ImageSlide({ round, room }: { round: Round; room: Room }) {
    return (
        <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
            {round.mediaUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={round.mediaUrl} alt={round.caption || "Immagine"} className="max-h-full max-w-full object-contain" />
            ) : (
                <p className="text-3xl text-muted">Immagine mancante</p>
            )}
            {round.caption && <p className="absolute inset-x-0 bottom-0 bg-black/80 px-12 py-6 text-center text-4xl font-extrabold">{round.caption}</p>}
            <p className="absolute left-4 top-4 rounded-lg bg-black/70 px-3 py-1 text-sm">
                Round {room.currentRoundIndex + 1}{room.totalRounds ? ` di ${room.totalRounds}` : ""}
            </p>
        </div>
    );
}

export function Winner({ winner, teams }: { winner: Team; teams: Team[] }) {
    return (
        <main style={teamStyle(winner.color)} className="flex min-h-screen flex-col items-center justify-center gap-8 bg-(--team) p-8 text-center text-(--ink)">
            <div className="animate-fade-in">
                <p className="text-3xl font-bold">Vince la partita</p>
                <h1 className="break-words text-[clamp(4rem,12vw,11rem)] font-extrabold leading-none">{winner.name}</h1>
                <p className="mt-2 text-4xl font-bold tabular-nums">{winner.score} punti</p>
            </div>
            <div className="w-full max-w-xl rounded-2xl bg-background p-4 text-foreground">
                <Scoreboard teams={teams} />
            </div>
        </main>
    );
}
