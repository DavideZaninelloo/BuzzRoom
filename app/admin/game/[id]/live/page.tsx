"use client";

import { useState, useEffect, use, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { useSocket } from "@/lib/useSocket";
import { Room, Game, Team } from "@/types/game";
import Scoreboard from "@/components/Scoreboard";

export default function LiveGameControl({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id: gameId } = use(params);
    const searchParams = useSearchParams();
    const rawRoomId = searchParams.get("roomId");
    const roomId = rawRoomId?.toUpperCase() || null;
    const router = useRouter();
    const { socket, isConnected } = useSocket();
    const hasJoinedRoom = useRef(false);

    const [game, setGame] = useState<Game | null>(null);
    const [room, setRoom] = useState<Room | null>(null);
    const [qrCode, setQrCode] = useState<string>("");
    const [joinUrl, setJoinUrl] = useState<string>("");
    const [buzzWinner, setBuzzWinner] = useState<{ team: Team } | null>(null);
    const [revealedClues, setRevealedClues] = useState<number[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        if (!roomId) {
            router.push("/admin");
            return;
        }

        // A 404 body ({error: ...}) is truthy: without res.ok checks the page
        // would render it as a Game/Room and crash on room.teams
        fetch(`/api/games/${gameId}`)
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Game non trovato"))))
            .then(setGame)
            .catch((err: Error) => setLoadError(err.message || "Game non trovato"));

        fetch(`/api/rooms/${roomId}`)
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Room non trovata o scaduta"))))
            .then(setRoom)
            .catch((err: Error) => setLoadError(err.message || "Room non trovata o scaduta"));

        const fetchSystemInfo = async () => {
            const res = await fetch("/api/system/info");
            const data = await res.json();
            const ip = data.ip || window.location.hostname;
            const protocol = window.location.protocol;
            const port = window.location.port ? `:${window.location.port}` : "";

            const url = `${protocol}//${ip}${port}/play/${roomId}`;
            setJoinUrl(url);

            import("qrcode").then((QRCode) => {
                QRCode.toDataURL(url, { width: 300, margin: 2 }).then(setQrCode);
            });
        };

        fetchSystemInfo();
    }, [roomId, gameId, router]);

    // Auto-join room as observer when socket connects
    useEffect(() => {
        if (!socket || !isConnected || !roomId || hasJoinedRoom.current) return;
        socket.emit("JOIN_AS_OBSERVER", { roomId });
        hasJoinedRoom.current = true;
    }, [socket, isConnected, roomId]);

    useEffect(() => {
        if (!isConnected && hasJoinedRoom.current) {
            hasJoinedRoom.current = false;
        }
    }, [isConnected]);

    // Listen for socket events
    useEffect(() => {
        if (!socket || !roomId) return;

        socket.on("ROOM_STATE", (updatedRoom: Room) => {
            setRoom(updatedRoom);
            if (!updatedRoom.buzzerState?.winnerTeamId || ["ROUND_INTRO", "ROUND_END", "GAME_END"].includes(updatedRoom.status)) {
                setBuzzWinner(null);
            }
            // Sync revealedClues from room state (handles reconnect)
            if (updatedRoom.revealedClues) {
                setRevealedClues(updatedRoom.revealedClues);
            }
        });

        socket.on("ROUND_START", () => {
            setBuzzWinner(null);
            setRevealedClues([]);
        });

        socket.on("BUZZ_OPEN", () => { });

        socket.on("BUZZ_WINNER", (data: { team: Team }) => {
            setBuzzWinner(data);
        });

        socket.on("ANSWER_CORRECT", () => {
            setBuzzWinner(null);
        });

        socket.on("ANSWER_WRONG", () => { });

        socket.on("CLUE_REVEALED", (data: { clueIndex: number }) => {
            setRevealedClues(prev => prev.includes(data.clueIndex) ? prev : [...prev, data.clueIndex]);
        });

        return () => {
            socket.off("ROOM_STATE");
            socket.off("ROUND_START");
            socket.off("BUZZ_OPEN");
            socket.off("BUZZ_WINNER");
            socket.off("ANSWER_CORRECT");
            socket.off("ANSWER_WRONG");
            socket.off("CLUE_REVEALED");
        };
    }, [socket, roomId]);

    const startRound = () => {
        if (socket && roomId) socket.emit("START_ROUND", { roomId });
    };

    const openBuzzer = () => {
        if (socket && roomId) socket.emit("OPEN_BUZZER", { roomId });
    };

    const closeBuzzer = () => {
        if (socket && roomId) socket.emit("CLOSE_BUZZER", { roomId });
    };

    const markCorrect = () => {
        if (socket && roomId) socket.emit("MARK_CORRECT", { roomId });
    };

    const markWrong = () => {
        if (socket && roomId) socket.emit("MARK_WRONG", { roomId });
    };

    const nextRound = () => {
        if (socket && roomId) socket.emit("NEXT_ROUND", { roomId });
    };

    const revealMedia = () => {
        if (socket && roomId) socket.emit("REVEAL_MEDIA", { roomId });
    };

    const revealAnswer = (answerIndex: number, teamId: string) => {
        if (socket && roomId) {
            socket.emit("REVEAL_ANSWER", { roomId, answerIndex, teamId });
        }
    };

    const revealClue = (clueIndex: number) => {
        if (socket && roomId) socket.emit("REVEAL_CLUE", { roomId, clueIndex });
    };

    const openScreenView = () => {
        window.open(`/screen/${roomId}`, "_blank");
    };

    if (loadError) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6">
                <div className="card text-center max-w-md">
                    <p className="text-4xl mb-4">🚪</p>
                    <h1 className="text-xl font-bold mb-2">{loadError}</h1>
                    <p className="text-muted text-sm mb-6">
                        La room potrebbe essere scaduta o il server è stato riavviato.
                        Torna alla dashboard e avvia una nuova room.
                    </p>
                    <button onClick={() => router.push("/admin")} className="btn btn-primary w-full">
                        ← Torna alla Dashboard
                    </button>
                </div>
            </div>
        );
    }

    if (!room || !game) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <span className="text-muted">Caricamento...</span>
            </div>
        );
    }

    const currentRoundData = game.rounds[room.currentRoundIndex];
    const isLobby = room.status === "LOBBY";
    const isBuzzOpen = room.status === "BUZZ_OPEN";
    const isGameEnd = room.status === "GAME_END";
    const roundType = currentRoundData?.type || "BUZZER";
    const hasMedia = Boolean(currentRoundData?.mediaUrl);
    const isMediaRevealed = room.mediaRevealed ?? false;
    const isImageSlide = roundType === "IMAGE_SLIDE";
    const isClueReveal = roundType === "CLUE_REVEAL";
    const currentCluePoints = isClueReveal && currentRoundData
        ? Math.max(0, currentRoundData.points - revealedClues.length * (currentRoundData.pointsDecrement ?? 0))
        : null;

    return (
        <div className="min-h-screen p-6">
            <div className="container">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-2xl font-bold">{game.name}</h1>
                        <div className="flex items-center gap-4 text-sm text-muted mt-1">
                            <span
                                className={`px-2 py-1 rounded ${isConnected ? "bg-secondary/20 text-secondary" : "bg-danger/20 text-danger"}`}
                            >
                                {isConnected ? "🟢 Connesso" : "🔴 Disconnesso"}
                            </span>
                            <span>Room: {roomId}</span>
                            <span>
                                {room.teams.length} squadre
                            </span>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={openScreenView} className="btn btn-outline">
                            📺 Apri Schermo
                        </button>
                        <button onClick={() => router.push("/admin")} className="btn btn-outline">
                            ← Dashboard
                        </button>
                    </div>
                </div>

                <div className="grid gap-6" style={{ gridTemplateColumns: "1fr 300px" }}>
                    {/* Main Control Area */}
                    <div className="flex flex-col gap-6">
                        {/* Current Status */}
                        <div className="card">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-bold">
                                    {isLobby
                                        ? "🎯 Lobby — In attesa giocatori"
                                        : isGameEnd
                                            ? "🏆 Partita Terminata!"
                                            : `Round ${room.currentRoundIndex + 1} di ${game.rounds.length}`}
                                </h2>
                                <div className="flex items-center gap-2">
                                    {!isLobby && !isGameEnd && (
                                        <span className={`
                                            px-3 py-1 rounded-full text-xs font-bold uppercase
                                            ${roundType === "BUZZER" ? "bg-orange-500/20 text-orange-400" :
                                                roundType === "MULTIPLE_CHOICE" ? "bg-blue-500/20 text-blue-400" :
                                                    roundType === "TRUE_FALSE" ? "bg-cyan-500/20 text-cyan-400" :
                                                        roundType === "IMAGE_SLIDE" ? "bg-pink-500/20 text-pink-400" :
                                                            roundType === "CLUE_REVEAL" ? "bg-amber-500/20 text-amber-400" :
                                                                "bg-purple-500/20 text-purple-400"}
                                        `}>
                                            {roundType === "BUZZER" ? "🔔 Buzzer" :
                                                roundType === "MULTIPLE_CHOICE" ? "📝 Multipla" :
                                                    roundType === "TRUE_FALSE" ? "✓✗ V/F" :
                                                        roundType === "IMAGE_SLIDE" ? "🖼️ Slide" :
                                                            roundType === "CLUE_REVEAL" ? "💡 Indizi" :
                                                                "📋 Lista"}
                                        </span>
                                    )}
                                    <span className="px-3 py-1 rounded-full bg-primary/20 text-primary text-xs">
                                        {room.status}
                                    </span>
                                </div>
                            </div>

                            {isLobby ? (
                                <div className="text-center py-8">
                                    <p className="text-muted mb-4">
                                        Invita le squadre scansionando il QR code
                                    </p>
                                    {qrCode && (
                                        <div className="inline-block bg-white p-4 rounded-lg">
                                            <Image src={qrCode} alt="QR Code" width={192} height={192} className="w-48 h-48" unoptimized />
                                        </div>
                                    )}
                                    <p className="mt-4 text-sm text-muted break-all">{joinUrl}</p>
                                    <button onClick={startRound} className="btn btn-primary mt-6" disabled={room.teams.length < 1}>
                                        ▶️ Inizia Partita
                                    </button>
                                </div>
                            ) : currentRoundData ? (
                                <div>
                                    {/* IMAGE_SLIDE: show caption + image thumbnail */}
                                    {isImageSlide ? (
                                        <div className="flex flex-col gap-3">
                                            {currentRoundData.mediaUrl && (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={currentRoundData.mediaUrl} alt="" className="w-full max-h-40 object-contain rounded-lg bg-black/20" />
                                            )}
                                            {currentRoundData.caption && (
                                                <p className="text-muted-foreground italic">{currentRoundData.caption}</p>
                                            )}
                                            <p className="text-sm text-pink-400">Slide immagine mostrata a schermo intero.</p>
                                        </div>
                                    ) : isClueReveal ? (
                                        /* CLUE_REVEAL: show hidden answer prominently */
                                        <div className="flex flex-col gap-3">
                                            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                                                <p className="text-xs uppercase tracking-wide text-amber-400 mb-1">Risposta nascosta (solo tu la vedi):</p>
                                                <p className="text-2xl font-black text-amber-300">{currentRoundData.question}</p>
                                            </div>
                                            <div className="flex gap-3 text-sm text-muted">
                                                <span>🎯 {currentRoundData.points} pt base</span>
                                                {(currentRoundData.pointsDecrement ?? 0) > 0 && (
                                                    <span>📉 -{currentRoundData.pointsDecrement}/indizio</span>
                                                )}
                                                {currentRoundData.penalty > 0 && <span>⚠️ -{currentRoundData.penalty} pt</span>}
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <p className="text-lg mb-4">{currentRoundData.question}</p>
                                            {hasMedia && (
                                                <div className="mb-4 text-muted">
                                                    📎 Media: {currentRoundData.mediaType} · {isMediaRevealed ? "svelata" : "nascosta"}
                                                </div>
                                            )}
                                            <div className="flex gap-2 text-sm text-muted">
                                                <span>🎯 {currentRoundData.points} pt</span>
                                                {currentRoundData.penalty > 0 && <span>⚠️ -{currentRoundData.penalty} pt</span>}
                                            </div>

                                            {/* Show correct answer to admin */}
                                            {currentRoundData.correctAnswer && (
                                                <div className="mt-3 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                                                    <p className="text-xs uppercase tracking-wide text-green-400 mb-1">Risposta corretta:</p>
                                                    <p className="text-green-300 font-bold">{currentRoundData.correctAnswer}</p>
                                                </div>
                                            )}

                                            {/* MC Options for admin reference */}
                                            {roundType === "MULTIPLE_CHOICE" && currentRoundData.options && (
                                                <div className="mt-3 grid grid-cols-2 gap-2">
                                                    {currentRoundData.options.filter(o => o).map((opt, i) => (
                                                        <div key={i} className={`px-3 py-2 rounded text-sm ${opt === currentRoundData.correctAnswer ? "bg-green-500/20 text-green-400 border border-green-500/30 font-bold" : "bg-white/5 text-muted-foreground"}`}>
                                                            {opt}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            ) : null}
                        </div>

                        {/* Buzz Winner Display (per squadra) */}
                        {buzzWinner && (
                            <div className="card bg-gradient-to-r from-secondary to-green-400 text-white">
                                <div className="text-center py-4">
                                    <p className="text-sm uppercase tracking-wide opacity-80">Ha Buzzato!</p>
                                    <p className="text-lg" style={{ color: buzzWinner.team.color }}>
                                        {buzzWinner.team.name}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Control Buttons — Dynamic per round type */}
                        {!isLobby && !isGameEnd && (
                            <div className="card">
                                <h3 className="font-bold mb-4">Controlli</h3>

                                {hasMedia && !isImageSlide && (
                                    <div className="mb-4">
                                        <button
                                            onClick={revealMedia}
                                            disabled={isMediaRevealed}
                                            className="btn btn-outline w-full"
                                        >
                                            {isMediaRevealed ? "✅ Media già mostrata" : "🎬 Mostra Media"}
                                        </button>
                                    </div>
                                )}

                                {/* IMAGE_SLIDE: no controls, just info */}
                                {isImageSlide && (
                                    <div className="text-center py-6">
                                        <p className="text-pink-400 font-medium mb-1">🖼️ Slide immagine in corso</p>
                                        <p className="text-muted-foreground text-sm">Visibile a schermo intero sul proiettore.</p>
                                    </div>
                                )}

                                {/* BUZZER CONTROLS */}
                                {roundType === "BUZZER" && (
                                    <div className="grid grid-cols-2 gap-3">
                                        {!buzzWinner ? (
                                            <>
                                                <button
                                                    onClick={openBuzzer}
                                                    disabled={isBuzzOpen}
                                                    className="btn btn-secondary"
                                                >
                                                    🔔 Apri Buzzer
                                                </button>
                                                <button
                                                    onClick={closeBuzzer}
                                                    disabled={!isBuzzOpen}
                                                    className="btn btn-outline"
                                                >
                                                    🔕 Chiudi Buzzer
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button onClick={markCorrect} className="btn btn-secondary">
                                                    ✅ Corretto
                                                </button>
                                                <button onClick={markWrong} className="btn btn-danger">
                                                    ❌ Sbagliato
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}

                                {/* MC / TF CONTROLS — Le squadre rispondono dal loro telefono */}
                                {(roundType === "MULTIPLE_CHOICE" || roundType === "TRUE_FALSE") && (
                                    <div className="text-center py-4">
                                        <p className="text-muted-foreground text-sm mb-3">
                                            Le squadre rispondono dal telefono.
                                        </p>
                                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-sm">
                                            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                                            In attesa risposte...
                                        </div>
                                    </div>
                                )}

                                {/* LIST GUESSING CONTROLS */}
                                {roundType === "LIST_GUESSING" && currentRoundData?.listAnswers && (
                                    <div>
                                        <p className="text-sm text-muted-foreground mb-4">
                                            Clicca sul pulsante della squadra che ha indovinato per svelare la risposta e assegnare i punti.
                                        </p>
                                        <div className="flex flex-col gap-2">
                                            {currentRoundData.listAnswers.map((answer, i) => {
                                                const isRevealed = room.revealedAnswers?.includes(i);
                                                return (
                                                    <div
                                                        key={i}
                                                        className={`
                                                            flex items-center gap-3 p-3 rounded-lg transition-all
                                                            ${isRevealed
                                                                ? "bg-green-500/10 border border-green-500/30"
                                                                : "bg-white/5 border border-white/10"}
                                                        `}
                                                    >
                                                        <span className={`
                                                            w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0
                                                            ${isRevealed ? "bg-green-500 text-white" : "bg-white/10 text-muted-foreground"}
                                                        `}>
                                                            {i + 1}
                                                        </span>
                                                        <span className={`flex-1 font-medium text-sm ${isRevealed ? "text-green-400" : ""}`}>
                                                            {answer}
                                                        </span>
                                                        {!isRevealed && (
                                                            <div className="flex gap-1">
                                                                {room.teams.map((team) => (
                                                                    <button
                                                                        key={team.id}
                                                                        onClick={() => revealAnswer(i, team.id)}
                                                                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all hover:scale-105 active:scale-95"
                                                                        style={{ backgroundColor: team.color }}
                                                                        title={`Assegna a ${team.name}`}
                                                                    >
                                                                        {team.name}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}
                                                        {isRevealed && (
                                                            <span className="text-green-400 text-sm">✓</span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-3">
                                            {room.revealedAnswers?.length || 0} / {currentRoundData.listAnswers.length} svelate
                                        </p>
                                    </div>
                                )}

                                {/* CLUE REVEAL CONTROLS */}
                                {isClueReveal && currentRoundData?.clues && (
                                    <div className="flex flex-col gap-3">
                                        {/* Current points available */}
                                        <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                                            <span className="text-sm text-amber-400">Punti disponibili ora:</span>
                                            <span className="text-xl font-black text-amber-300">{currentCluePoints} pt</span>
                                        </div>

                                        {/* Clue list */}
                                        <div className="flex flex-col gap-2">
                                            {currentRoundData.clues.map((clue, i) => {
                                                const isRevealed = revealedClues.includes(i);
                                                return (
                                                    <div
                                                        key={i}
                                                        className={`flex items-center gap-3 p-3 rounded-lg transition-all
                                                            ${isRevealed ? "bg-amber-500/10 border border-amber-500/30" : "bg-white/5 border border-white/10"}`}
                                                    >
                                                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0
                                                            ${isRevealed ? "bg-amber-500 text-white" : "bg-white/10 text-muted-foreground"}`}>
                                                            {i + 1}
                                                        </span>
                                                        <span className={`flex-1 text-sm ${isRevealed ? "text-amber-300" : "text-white"}`}>
                                                            {clue}
                                                        </span>
                                                        {!isRevealed ? (
                                                            <button
                                                                onClick={() => revealClue(i)}
                                                                className="btn btn-sm px-3 py-1.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-white transition-all text-xs font-bold"
                                                            >
                                                                Rivela
                                                            </button>
                                                        ) : (
                                                            <span className="text-amber-400 text-sm">✓</span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {revealedClues.length} / {currentRoundData.clues.length} indizi rivelati
                                        </p>

                                        {/* Buzz winner controls for CLUE_REVEAL */}
                                        {buzzWinner && (
                                            <div className="mt-2 grid grid-cols-2 gap-3">
                                                <button onClick={markCorrect} className="btn btn-secondary">
                                                    ✅ Corretto (+{currentCluePoints} pt)
                                                </button>
                                                <button onClick={markWrong} className="btn btn-danger">
                                                    ❌ Sbagliato
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <button onClick={nextRound} className="btn btn-primary w-full mt-4">
                                    ⏭️ Prossimo Round
                                </button>
                            </div>
                        )}

                        {/* Game End */}
                        {isGameEnd && (
                            <div className="card text-center">
                                <h2 className="text-3xl font-bold mb-4">🎉 Partita Terminata!</h2>
                                <button onClick={() => router.push("/admin")} className="btn btn-primary">
                                    Torna alla Dashboard
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sidebar - Scoreboard */}
                    <div className="flex flex-col gap-4">
                        <div className="card">
                            <h3 className="font-bold mb-4">Classifica (Audit)</h3>
                            {room.teams.length > 0 ? (
                                <div className="space-y-4">
                                    {/* Simple Scoreboard */}
                                    <Scoreboard teams={room.teams} highlightTeamId={buzzWinner?.team.id} />

                                    {/* Manual Adjustments */}
                                    <div className="pt-4 border-t border-white/10">
                                        <p className="text-xs font-bold text-muted-foreground uppercase mb-3">Correzione Punteggi</p>
                                        <div className="grid gap-2">
                                            {room.teams.map(team => (
                                                <div key={team.id} className="flex items-center justify-between bg-white/5 p-2 rounded">
                                                    <span className="font-bold text-sm truncate w-24" style={{ color: team.color }}>{team.name}</span>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            onClick={() => {
                                                                if (confirm(`Togliere 1 punto a ${team.name}?`)) {
                                                                    fetch(`/api/rooms/${roomId}`, {
                                                                        method: "POST",
                                                                        headers: { "Content-Type": "application/json" },
                                                                        body: JSON.stringify({ action: "UPDATE_SCORE", teamId: team.id, points: -1 })
                                                                    });
                                                                }
                                                            }}
                                                            className="w-6 h-6 flex items-center justify-center rounded bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition-colors text-lg leading-none pb-1"
                                                        >
                                                            -
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                fetch(`/api/rooms/${roomId}`, {
                                                                    method: "POST",
                                                                    headers: { "Content-Type": "application/json" },
                                                                    body: JSON.stringify({ action: "UPDATE_SCORE", teamId: team.id, points: 1 })
                                                                });
                                                            }}
                                                            className="w-6 h-6 flex items-center justify-center rounded bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-white transition-colors text-lg leading-none pb-1"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-muted text-sm">Nessuna squadra</p>
                            )}
                        </div>

                        {/* Nessuna lista giocatori: ogni telefono rappresenta una squadra */}
                    </div>
                </div>
            </div>
        </div>
    );
}
