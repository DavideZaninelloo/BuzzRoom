import Scoreboard from "@/components/Scoreboard";
import { teamStyle } from "@/lib/teamColors";
import AnswerPad from "./AnswerPad";
import BuzzPad from "./BuzzPad";
import type { usePlayerRoom } from "./usePlayerRoom";

const NEUTRAL = "#fbf4ea"; // before the team is restored after a reload

export default function PlayerGame({ player }: { player: ReturnType<typeof usePlayerRoom> }) {
    const { room, currentRound, myTeam, buzzWinner, isTeamLocked, scoreFlash, isConnected, timeLeft, progress } = player;

    const status = room?.status;
    const isLobby = !room || status === "LOBBY";
    const isGameEnd = status === "GAME_END";
    const isPlaying = !isLobby && !isGameEnd;
    const roundType = currentRound?.type ?? "BUZZER";
    const isBuzzRound = roundType === "BUZZER" || roundType === "CLUE_REVEAL";
    const isAnswerRound = roundType === "MULTIPLE_CHOICE" || roundType === "TRUE_FALSE";
    const canBuzz = Boolean(status === "BUZZ_OPEN" && room?.buzzerState?.isOpen && !isTeamLocked && !buzzWinner && isConnected);

    const prompt = !currentRound ? ""
        : roundType === "CLUE_REVEAL" ? "Indovina la risposta: gli indizi sono sullo schermo."
            : roundType === "IMAGE_SLIDE" ? ""
                : currentRound.question;

    return (
        <div style={teamStyle(myTeam?.color ?? NEUTRAL)} className="flex h-dvh touch-none flex-col gap-3 overflow-hidden bg-(--team) p-4 text-(--ink)">
            {!isConnected && (
                <p role="status" className="rounded-lg bg-background py-1.5 text-center text-sm font-bold text-foreground">Riconnessione in corso…</p>
            )}

            <header className="flex items-baseline justify-between gap-4">
                <h1 className="truncate text-2xl font-extrabold">{myTeam?.name ?? "Squadra"}</h1>
                <p className="relative shrink-0 text-4xl font-extrabold tabular-nums">
                    <span className="sr-only">Punti: </span>
                    {myTeam?.score ?? 0}
                    {scoreFlash && (
                        <span className="animate-fade-in absolute bottom-1 right-full mr-3 text-xl">
                            {scoreFlash.positive ? "+" : "-"}{scoreFlash.points}
                        </span>
                    )}
                </p>
            </header>

            {room && room.teams.length > 1 && <Scoreboard teams={room.teams} compact highlightTeamId={myTeam?.id} />}

            {isPlaying && prompt && <p className="line-clamp-5 text-xl font-bold leading-snug">{prompt}</p>}

            <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center">
                {isLobby && <p className="text-3xl font-extrabold">Sei dentro.<br />Aspetta il Master.</p>}

                {isGameEnd && <p className="text-4xl font-extrabold">Partita finita.<br />Guarda lo schermo.</p>}

                {isPlaying && isBuzzRound && (
                    <BuzzPad
                        canBuzz={canBuzz}
                        isLocked={isTeamLocked}
                        winner={buzzWinner?.team ?? null}
                        isMine={buzzWinner?.team.id === myTeam?.id}
                        openLabel={roundType === "CLUE_REVEAL" ? "La so!" : "Premi"}
                        waitLabel="Aspetta"
                        onBuzz={player.handleBuzz}
                    />
                )}

                {isPlaying && isAnswerRound && currentRound && (
                    <AnswerPad
                        round={currentRound}
                        isReady={player.answersReady}
                        hasAnswered={player.hasAnswered}
                        isDisabled={status === "SCORING" || player.hasAnswered || !isConnected || !player.answersReady}
                        onAnswer={player.submitAnswer}
                    />
                )}

                {isPlaying && roundType === "LIST_GUESSING" && (
                    <>
                        <p className="text-3xl font-extrabold">Rispondi a voce</p>
                        <p className="text-lg font-bold">{currentRound?.listAnswers?.length ?? "?"} risposte da indovinare</p>
                    </>
                )}

                {isPlaying && roundType === "IMAGE_SLIDE" && <p className="text-4xl font-extrabold">Guarda lo schermo</p>}
            </main>

            {room?.timer && status === "BUZZ_OPEN" && (
                <div>
                    <div className="h-2 overflow-hidden rounded-full border border-(--ink)">
                        <div className="h-full bg-(--ink)" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-1 text-center font-extrabold tabular-nums">{timeLeft ?? 0} secondi</p>
                </div>
            )}
        </div>
    );
}
