import Scoreboard from "@/components/Scoreboard";
import MediaPlayer from "@/components/MediaPlayer";
import { teamStyle } from "@/lib/teamColors";
import { ROUND_NAMES } from "@/lib/roundNames";
import { Room } from "@/types/game";
import { HiddenList, OptionsBoard } from "./RoundBoards";
import type { useScreenRoom } from "./useScreenRoom";

type ScreenState = ReturnType<typeof useScreenRoom> & { room: Room };

export default function RoundView({ roomId, screen }: { roomId: string; screen: ScreenState }) {
    const { room, currentRound, buzzWinner, lastAnswer, revealedClues, isConnected, timeLeft, progress } = screen;
    const roundType = currentRound?.type ?? "BUZZER";
    const isClueReveal = roundType === "CLUE_REVEAL";
    const showMedia = Boolean(currentRound?.mediaUrl) && (screen.mediaRevealedLocal || Boolean(room.mediaRevealed));
    const cluePoints = Math.max(0, (currentRound?.points || 10) - revealedClues.length * (currentRound?.pointsDecrement ?? 0));
    const showTimer = Boolean(room.timer) && timeLeft !== null && room.status === "BUZZ_OPEN";

    return (
        <div className="flex min-h-screen">
            <main className="flex min-w-0 flex-1 flex-col">
                <header className="flex items-center justify-between gap-4 px-10 pt-8 text-2xl font-bold">
                    <p>Round {room.currentRoundIndex + 1}{room.totalRounds ? ` di ${room.totalRounds}` : ""} · {ROUND_NAMES[roundType]}</p>
                    {showTimer && <p className="text-6xl font-extrabold tabular-nums">{timeLeft}</p>}
                </header>
                {showTimer && (
                    <div className="mx-10 mt-2 h-3 overflow-hidden rounded-full bg-surface">
                        <div className={`h-full ${progress < 25 ? "bg-danger" : "bg-foreground"}`} style={{ width: `${progress}%` }} />
                    </div>
                )}

                {/* The colour of whoever buzzed takes over the screen */}
                {buzzWinner && (
                    <section role="status" style={teamStyle(buzzWinner.team.color)} className="animate-fade-in mx-10 mt-6 rounded-3xl bg-(--team) px-8 py-8 text-center text-(--ink)">
                        <p className="break-words text-[clamp(3rem,8vw,8rem)] font-extrabold leading-none">{buzzWinner.team.name}</p>
                        <p className="mt-2 text-3xl font-bold">ha premuto per prima</p>
                    </section>
                )}
                {!buzzWinner && lastAnswer && (
                    <section role="status" style={teamStyle(lastAnswer.team.color)} className="animate-fade-in mx-10 mt-6 flex flex-wrap items-baseline justify-center gap-x-6 rounded-3xl bg-(--team) px-8 py-5 text-4xl font-extrabold text-(--ink)">
                        <span>{lastAnswer.correct ? "Giusto" : "Sbagliato"}</span>
                        <span className="truncate">{lastAnswer.team.name}</span>
                        {lastAnswer.points > 0 && <span className="tabular-nums">{lastAnswer.correct ? "+" : "-"}{lastAnswer.points}</span>}
                    </section>
                )}

                <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-8 px-10 py-8 text-center">
                    {!currentRound && <p className="text-3xl text-muted">In attesa…</p>}

                    {currentRound && !isClueReveal && (
                        <>
                            {showMedia && <MediaPlayer round={currentRound} autoplay />}
                            <p className="screen-question">{currentRound.question}</p>
                        </>
                    )}

                    {currentRound && (roundType === "MULTIPLE_CHOICE" || roundType === "TRUE_FALSE") && <OptionsBoard round={currentRound} />}

                    {currentRound && isClueReveal && (
                        <>
                            <p className="screen-question">Che cos&apos;è?</p>
                            <HiddenList items={currentRound.clues ?? []} revealed={revealedClues} />
                            <p className="text-3xl font-extrabold">Vale {cluePoints} punti</p>
                        </>
                    )}

                    {currentRound?.listAnswers && roundType === "LIST_GUESSING" && (
                        <HiddenList items={currentRound.listAnswers} revealed={room.revealedAnswers ?? []} />
                    )}

                    {currentRound && (roundType === "BUZZER" || isClueReveal) && !buzzWinner && (
                        <p className={`self-center rounded-full px-10 py-3 text-3xl font-extrabold ${room.status === "BUZZ_OPEN" ? "bg-foreground text-background" : "border-2 border-border text-muted"}`}>
                            {room.status === "BUZZ_OPEN" ? "Buzzer aperto" : "Buzzer chiuso"}
                        </p>
                    )}
                </div>
            </main>

            <aside className="flex w-96 shrink-0 flex-col gap-4 bg-surface p-6">
                <h2 className="text-2xl font-extrabold">Classifica</h2>
                <Scoreboard teams={room.teams} highlightTeamId={buzzWinner?.team.id ?? lastAnswer?.team.id} />
                <p className="mt-auto flex justify-between text-sm text-muted">
                    <span>Stanza {roomId}</span>
                    <span>{isConnected ? "Collegata" : "Riconnessione…"}</span>
                </p>
            </aside>
        </div>
    );
}
