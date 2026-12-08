import { Room, Round } from "@/types/game";
import { ClueControls, ListControls } from "./RevealControls";
import type { LiveState } from "./useLiveRoom";

export default function RoundControls({ live, room, round }: { live: LiveState; room: Room; round: Round }) {
    const isSlide = round.type === "IMAGE_SLIDE";
    const isBuzzOpen = room.status === "BUZZ_OPEN";
    const mediaRevealed = room.mediaRevealed ?? false;
    const cluePoints = Math.max(0, round.points - live.revealedClues.length * (round.pointsDecrement ?? 0));

    return (
        <section className="card flex flex-col gap-4">
            <h2 className="font-extrabold">Controlli</h2>

            {round.mediaUrl && !isSlide && (
                <button onClick={live.revealMedia} disabled={mediaRevealed} className="btn btn-outline">
                    {mediaRevealed ? "Allegato già mostrato" : "Mostra allegato"}
                </button>
            )}

            {isSlide && <p className="text-muted">L&apos;immagine è a schermo intero sulla TV.</p>}

            {round.type === "BUZZER" && !live.buzzWinner && (
                <div className="grid grid-cols-2 gap-3">
                    <button onClick={live.openBuzzer} disabled={isBuzzOpen} className="btn btn-secondary">Apri buzzer</button>
                    <button onClick={live.closeBuzzer} disabled={!isBuzzOpen} className="btn btn-outline">Chiudi buzzer</button>
                </div>
            )}

            {(round.type === "BUZZER" || round.type === "CLUE_REVEAL") && live.buzzWinner && (
                <div className="grid grid-cols-2 gap-3">
                    <button onClick={live.markCorrect} className="btn btn-secondary">
                        Giusto{round.type === "CLUE_REVEAL" ? ` (+${cluePoints})` : ""}
                    </button>
                    <button onClick={live.markWrong} className="btn btn-danger">Sbagliato</button>
                </div>
            )}

            {(round.type === "MULTIPLE_CHOICE" || round.type === "TRUE_FALSE") && (
                <p className="text-muted">Le squadre rispondono dal telefono. I punti si assegnano da soli.</p>
            )}

            {round.type === "LIST_GUESSING" && round.listAnswers && (
                <ListControls answers={round.listAnswers} revealed={room.revealedAnswers ?? []} teams={room.teams} onReveal={live.revealAnswer} />
            )}

            {round.type === "CLUE_REVEAL" && round.clues && (
                <ClueControls clues={round.clues} revealed={live.revealedClues} points={cluePoints} onReveal={live.revealClue} />
            )}

            <button onClick={live.nextRound} className="btn btn-primary">Prossimo round</button>
        </section>
    );
}
