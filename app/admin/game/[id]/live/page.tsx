"use client";

import { use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import RoundBrief from "./RoundBrief";
import RoundControls from "./RoundControls";
import ScorePanel from "./ScorePanel";
import { teamStyle } from "@/lib/teamColors";
import { useLiveRoom } from "./useLiveRoom";

export default function LiveGameControl({ params }: { params: Promise<{ id: string }> }) {
    const { id: gameId } = use(params);
    const roomId = useSearchParams().get("roomId")?.toUpperCase() || null;
    const router = useRouter();
    const live = useLiveRoom(gameId, roomId);
    const { room, game, buzzWinner } = live;

    if (live.loadError) {
        return (
            <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
                <h1 className="text-3xl font-extrabold">{live.loadError}</h1>
                <p className="text-muted">La stanza potrebbe essere scaduta o il server è stato riavviato. Avvia una nuova stanza dalla regia.</p>
                <button onClick={() => router.push("/admin")} className="btn btn-primary">Torna ai quiz</button>
            </main>
        );
    }

    if (!room || !game) return <p className="p-6 text-muted">Caricamento…</p>;

    const isLobby = room.status === "LOBBY";
    const isGameEnd = room.status === "GAME_END";
    const round = game.rounds[room.currentRoundIndex];

    return (
        <div className="mx-auto max-w-6xl p-6">
            <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold">{game.name}</h1>
                    <p className="mt-1 text-muted">
                        Stanza <span className="font-mono font-bold text-foreground">{roomId}</span> · {room.teams.length} squadre ·{" "}
                        <span className={live.isConnected ? "" : "font-bold text-danger"}>{live.isConnected ? "Collegata" : "Scollegata"}</span>
                    </p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => window.open(`/screen/${roomId}`, "_blank")} className="btn btn-outline">Apri lo schermo TV</button>
                    <button onClick={() => router.push("/admin")} className="btn btn-outline">Torna ai quiz</button>
                </div>
            </header>

            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                <div className="flex min-w-0 flex-col gap-4">
                    {buzzWinner && (
                        <p role="status" style={teamStyle(buzzWinner.team.color)} className="animate-fade-in rounded-2xl bg-(--team) px-6 py-4 text-3xl font-extrabold text-(--ink)">
                            Ha premuto {buzzWinner.team.name}
                        </p>
                    )}

                    {isLobby && (
                        <section className="card flex flex-col items-center gap-4 text-center">
                            <h2 className="text-2xl font-extrabold">Fai entrare le squadre</h2>
                            {live.qrCode && <Image src={live.qrCode} alt="QR per entrare" width={192} height={192} className="h-48 w-48 rounded-xl" unoptimized />}
                            <p className="break-all text-muted">{live.joinUrl}</p>
                            <button onClick={live.startRound} className="btn btn-primary" disabled={room.teams.length < 1}>Inizia partita</button>
                        </section>
                    )}

                    {isGameEnd && (
                        <section className="card text-center">
                            <h2 className="mb-4 text-3xl font-extrabold">Partita finita</h2>
                            <button onClick={() => router.push("/admin")} className="btn btn-primary">Torna ai quiz</button>
                        </section>
                    )}

                    {!isLobby && !isGameEnd && round && (
                        <>
                            <RoundBrief round={round} number={room.currentRoundIndex + 1} total={game.rounds.length} mediaRevealed={room.mediaRevealed ?? false} />
                            <RoundControls live={live} room={room} round={round} />
                        </>
                    )}
                </div>

                <ScorePanel roomId={room.id} teams={room.teams} highlightTeamId={buzzWinner?.team.id} />
            </div>
        </div>
    );
}
