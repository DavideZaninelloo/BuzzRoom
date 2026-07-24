"use client";

import { useState, useEffect, use, useRef } from "react";
import { useSocket } from "@/lib/useSocket";
import Image from "next/image";
import { Room, Round, Team, Game } from "@/types/game";
import Scoreboard from "@/components/Scoreboard";
import MediaPlayer from "@/components/MediaPlayer";
import QRCode from "qrcode";

export default function ScreenView({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId: rawRoomId } = use(params);
    const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase
    const { socket, isConnected } = useSocket();
    const hasJoinedRoom = useRef(false);

    const [room, setRoom] = useState<Room | null>(null);
    const [game, setGame] = useState<Game | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ team: Team } | null>(null);
    const [lastAnswer, setLastAnswer] = useState<{
        correct: boolean;
        team: Team;
        points: number;
    } | null>(null);
    const [gameWinner, setGameWinner] = useState<Team | null>(null);
    const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
    const [roomError, setRoomError] = useState<string | null>(null);
    const lastRoundIndexRef = useRef<number | null>(null);
    // FIX: Clock offset for timer synchronization (server clock - local clock)
    const clockOffsetRef = useRef(0);
    // FIX: Local mediaRevealed state updated by dedicated MEDIA_REVEALED event
    const [mediaRevealedLocal, setMediaRevealedLocal] = useState(false);
    // CLUE_REVEAL: track which clues have been revealed
    const [revealedClues, setRevealedClues] = useState<number[]>([]);
    // Timer Logic
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [progress, setProgress] = useState(100);

    const playSound = (type: string) => {
        // Play sound from public/sounds folder
        const audio = new Audio(`/sounds/${type}.mp3`);
        audio.play().catch(e => console.log("Audio play failed (user interaction needed first?):", e));
    };

    // Generate QR Code on mount
    useEffect(() => {
        if (!roomId) return;

        const fetchSystemInfo = async () => {
            const res = await fetch("/api/system/info");
            const data = await res.json();
            const ip = data.ip || window.location.hostname;
            const protocol = window.location.protocol;
            const port = window.location.port ? `:${window.location.port}` : "";

            const joinUrl = `${protocol}//${ip}${port}/play/${roomId}`;

            QRCode.toDataURL(joinUrl, {
                width: 400,
                margin: 2,
                // Dark modules on white so phone cameras can read the QR
                color: {
                    dark: "#0f172a",
                    light: "#ffffff"
                }
            }).then(setQrCodeUrl);
        };

        fetchSystemInfo();
    }, [roomId]);

    // Auto-join room as observer when socket connects
    useEffect(() => {
        if (!socket || !isConnected || !roomId || hasJoinedRoom.current) return;

        console.log("[Screen] Socket connected, joining room as observer:", roomId);
        socket.emit("JOIN_AS_OBSERVER", { roomId });
        hasJoinedRoom.current = true;
    }, [socket, isConnected, roomId]);

    // Reset hasJoinedRoom when socket disconnects
    useEffect(() => {
        if (!isConnected && hasJoinedRoom.current) {
            console.log("[Screen] Socket disconnected, will rejoin on reconnect");
            hasJoinedRoom.current = false;
        }
    }, [isConnected]);

    // Listen for socket events
    useEffect(() => {
        if (!socket || !roomId) return;

        socket.on("ROOM_STATE", (updatedRoom: Room) => {
            console.log("[Screen] 📦 ROOM_STATE received", {
                status: updatedRoom.status,
                buzzerOpen: updatedRoom.buzzerState?.isOpen,
            });
            // FIX: calculate clock offset for timer synchronization
            if (updatedRoom.serverTimestamp) {
                clockOffsetRef.current = updatedRoom.serverTimestamp - Date.now();
            }
            setRoom(updatedRoom);
            // Sync mediaRevealed from room state (handles reconnect scenarios)
            if (updatedRoom.mediaRevealed) setMediaRevealedLocal(true);
            // Sync revealedClues for reconnect resilience
            if (updatedRoom.revealedClues) setRevealedClues(updatedRoom.revealedClues);
        });

        socket.on("ROUND_START", ({ round }: { round: Round }) => {
            console.log("[Screen] 📝 ROUND_START received:", round.question);
            setCurrentRound(round);
            setBuzzWinner(null);
            setLastAnswer(null);
            // FIX: reset local media state on new round
            setMediaRevealedLocal(false);
            // CLUE_REVEAL: reset revealed clues on new round
            setRevealedClues([]);
        });

        socket.on("CLUE_REVEALED", ({ clueIndex }: { clueIndex: number }) => {
            console.log("[Screen] 💡 CLUE_REVEALED:", clueIndex);
            setRevealedClues(prev => prev.includes(clueIndex) ? prev : [...prev, clueIndex]);
        });

        // FIX: Dedicated MEDIA_REVEALED event for immediate screen update
        socket.on("MEDIA_REVEALED", () => {
            console.log("[Screen] 🎬 MEDIA_REVEALED received");
            setMediaRevealedLocal(true);
        });

        socket.on("BUZZ_OPEN", () => {
            console.log("[Screen] 🔔 BUZZ_OPEN received");
            setBuzzWinner(null);
        });

        socket.on("BUZZ_WINNER", (data: { team: Team }) => {
            console.log("[Screen] 🏆 BUZZ_WINNER received for team:", data.team.name);
            setBuzzWinner(data);
            playSound("buzz");
        });

        socket.on("ANSWER_CORRECT", (data: { team: Team; points: number }) => {
            setLastAnswer({ correct: true, team: data.team, points: data.points });
            setBuzzWinner(null);
            playSound("correct");
        });

        socket.on("ANSWER_WRONG", (data: { team: Team; penalty: number }) => {
            setLastAnswer({ correct: false, team: data.team, points: data.penalty });
            setBuzzWinner(null);
            playSound("wrong");
        });

        socket.on("ANSWER_REVEALED", (data: { answerIndex: number; team: Team; answer: string }) => {
            console.log("[Screen] 🎯 ANSWER_REVEALED:", data.answer, "by", data.team.name);
            playSound("correct");
        });

        socket.on("GAME_END", (data: { winner: Team }) => {
            setGameWinner(data.winner);
            playSound("gameEnd");
        });

        socket.on("ERROR", (data: { message: string }) => {
            // Without this, a Screen opened on a dead/expired room spins
            // forever on "Connessione in corso..."
            if (data?.message === "Room not found") {
                setRoomError(data.message);
            }
        });

        return () => {
            socket.off("ROOM_STATE");
            socket.off("ROUND_START");
            socket.off("BUZZ_OPEN");
            socket.off("BUZZ_WINNER");
            socket.off("ANSWER_CORRECT");
            socket.off("ANSWER_WRONG");
            socket.off("ANSWER_REVEALED");
            socket.off("MEDIA_REVEALED");
            socket.off("CLUE_REVEALED");
            socket.off("GAME_END");
            socket.off("ERROR");
        };
    }, [socket, roomId]);

    useEffect(() => {
        if (!room) return;

        let clearId: ReturnType<typeof setTimeout> | null = null;

        if (lastRoundIndexRef.current !== room.currentRoundIndex) {
            lastRoundIndexRef.current = room.currentRoundIndex;
            clearId = setTimeout(() => {
                setLastAnswer(null);
                setBuzzWinner(null);
            }, 0);
        }

        let cancelled = false;
        let timeoutId: ReturnType<typeof setTimeout> | null = null;

        const scheduleSetRound = (roundToSet: Round | null) => {
            timeoutId = setTimeout(() => setCurrentRound(roundToSet), 0);
        };

        if (room.status === "LOBBY") {
            scheduleSetRound(null);
            return () => {
                cancelled = true;
                if (timeoutId) clearTimeout(timeoutId);
            };
        }

        if (!game || game.id !== room.gameId) {
            fetch(`/api/games/${room.gameId}`)
                .then((res) => res.json())
                .then((gameData: Game) => {
                    if (cancelled) return;
                    setGame(gameData);
                    const idx = room.currentRoundIndex;
                    const nextRound = gameData.rounds[idx] || null;
                    if (nextRound?.id !== currentRound?.id) {
                        scheduleSetRound(nextRound);
                    }
                })
                .catch(() => {
                    // Ignore fetch errors for now; socket events still update round
                });
        } else {
            const idx = room.currentRoundIndex;
            const nextRound = game.rounds[idx] || null;
            if (nextRound?.id !== currentRound?.id) {
                scheduleSetRound(nextRound);
            }
        }

        return () => {
            cancelled = true;
            if (timeoutId) clearTimeout(timeoutId);
            if (clearId) clearTimeout(clearId);
        };
    }, [room, game, currentRound?.id]);

    useEffect(() => {
        if (!room?.timer) {
            const id = setTimeout(() => {
                setTimeLeft(null);
                setProgress(100);
            }, 0);
            return () => clearTimeout(id);
        }

        // FIX: store rafId for cleanup to prevent memory leak
        let rafId = 0;
        const updateTimer = () => {
            // FIX: use clock offset to synchronize timer across devices
            const serverNow = Date.now() + clockOffsetRef.current;
            const remaining = Math.max(0, Math.ceil((room.timer!.expiresAt - serverNow) / 1000));
            const totalDuration = room.timer!.duration * 1000;
            const elapsed = totalDuration - (room.timer!.expiresAt - serverNow);
            const pct = Math.max(0, Math.min(100, (1 - elapsed / totalDuration) * 100));

            setTimeLeft(remaining);
            setProgress(pct);

            if (remaining > 0) {
                rafId = requestAnimationFrame(updateTimer);
            }
        };

        rafId = requestAnimationFrame(updateTimer);
        // FIX: cancel animation frame on cleanup
        return () => cancelAnimationFrame(rafId);
    }, [room?.timer]);

    if (roomError) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
                <div className="text-center">
                    <div className="text-6xl mb-4">🚪</div>
                    <h1 className="text-3xl font-bold mb-2">Room non trovata</h1>
                    <p className="text-muted text-lg">
                        La room <span className="font-mono font-bold">{roomId}</span> non esiste o è scaduta.
                    </p>
                    <p className="text-muted mt-2">Crea una nuova room dalla dashboard Master.</p>
                </div>
            </div>
        );
    }

    if (!room) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
                <div className="text-center">
                    <div className="text-6xl mb-4 animate-pulse">🎮</div>
                    <p className="text-muted">Connessione in corso...</p>
                </div>
            </div>
        );
    }

    // Game End Screen
    if (gameWinner) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[var(--background)] to-[var(--surface)]">
                <div className="text-center animate-fade-in">
                    <p className="text-6xl mb-4">🏆</p>
                    <h1 className="text-5xl font-bold mb-4">Vincitore!</h1>
                    <div
                        className="text-6xl font-bold mb-4"
                        style={{ color: gameWinner.color }}
                    >
                        {gameWinner.name}
                    </div>
                    <p className="text-3xl text-muted">{gameWinner.score} punti</p>
                </div>
                {room && (
                    <div className="mt-12 w-full max-w-md px-4">
                        <h3 className="text-xl font-bold text-center mb-4">Classifica Finale</h3>
                        <Scoreboard teams={room.teams} />
                    </div>
                )}
            </div>
        );
    }



    // Lobby Screen
    if (room.status === "LOBBY") {
        return (
            <div className="min-h-screen flex bg-gradient-to-br from-[#0f172a] to-[#1e293b] p-8">
                {/* Left Side: Instructions & QR */}
                <div className="flex-1 flex flex-col items-center justify-center text-center border-r border-white/10 pr-8">
                    <h1 className="text-7xl font-black bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent mb-6 animate-pulse-slow">
                        Unisciti al Gioco!
                    </h1>

                    <div className="card bg-white p-4 mb-8 shadow-[0_0_50px_rgba(255,255,255,0.1)] transform hover:scale-105 transition-transform duration-500">
                        {qrCodeUrl ? (
                            <Image src={qrCodeUrl} alt="Join QR Code" width={400} height={400} className="w-[400px] h-[400px]" unoptimized />
                        ) : (
                            <div className="w-[400px] h-[400px] animate-pulse bg-gray-200" />
                        )}
                    </div>

                    <div className="flex flex-col gap-2">
                        <p className="text-2xl text-muted-foreground">Scansiona per entrare</p>
                        <p className="text-xl font-mono bg-black/20 px-4 py-2 rounded-lg border border-white/5">
                            Room ID: <span className="text-primary font-bold">{roomId}</span>
                        </p>
                    </div>
                </div>

                {/* Right Side: Teams only (1 telefono per squadra) */}
                <div className="w-1/3 pl-8 flex flex-col">
                    <div className="mb-8">
                        <h2 className="text-3xl font-bold mb-4 border-b border-white/10 pb-2">
                            Squadre <span className="text-muted-foreground text-xl">({room.teams.length})</span>
                        </h2>
                        {room.teams.length === 0 ? (
                            <p className="text-muted-foreground italic">In attesa che le squadre vengano create...</p>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {room.teams.map((team) => (
                                    <div
                                        key={team.id}
                                        className="card p-4 flex justify-between items-center transform transition-all hover:translate-x-2"
                                        style={{ borderLeft: `6px solid ${team.color}` }}
                                    >
                                        <span className="text-2xl font-bold">{team.name}</span>
                                        <span className="text-sm px-3 py-1 bg-black/20 rounded-lg">
                                            1 telefono
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Nessuna lista giocatori: ogni telefono rappresenta una squadra */}
                </div>
            </div>
        );
    }

    // Helper: Determine round type
    const roundType = currentRound?.type || "BUZZER";
    const isImageSlide = roundType === "IMAGE_SLIDE";
    const isClueReveal = roundType === "CLUE_REVEAL";
    // FIX: use local mediaRevealedLocal (updated by dedicated MEDIA_REVEALED event) for immediate response
    // falls back to room.mediaRevealed for consistency after reconnect
    const showMedia = Boolean(currentRound?.mediaUrl) && (mediaRevealedLocal || Boolean(room.mediaRevealed));
    const MC_COLORS = ["#ef4444", "#3b82f6", "#eab308", "#22c55e"];
    // CLUE_REVEAL: compute current available points
    const currentCluePoints = isClueReveal
        ? Math.max(0, (currentRound?.points || 10) - revealedClues.length * (currentRound?.pointsDecrement ?? 0))
        : null;

    // IMAGE_SLIDE: fullscreen image with optional caption
    if (isImageSlide && currentRound) {
        return (
            <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden">
                {currentRound.mediaUrl ? (
                    <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={currentRound.mediaUrl}
                            alt={currentRound.caption || "Slide"}
                            className="max-w-full max-h-full object-contain"
                        />
                        {currentRound.caption && (
                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-12 py-8">
                                <p className="text-white text-3xl font-bold text-center">{currentRound.caption}</p>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="text-center text-white/40">
                        <p className="text-6xl mb-4">🖼️</p>
                        <p className="text-2xl">Slide</p>
                    </div>
                )}
                {/* Round counter overlay */}
                <div className="absolute top-4 left-4 text-white/40 text-sm">
                    Round {room.currentRoundIndex + 1} {game ? `/ ${game.rounds.length}` : ""}
                </div>
            </div>
        );
    }

    // Main Game Screen
    return (
        <div className="min-h-screen flex bg-[var(--background)]">
            {/* Main Content - 75% */}
            <div className="flex-1 flex flex-col p-8">
                {/* Round Info */}
                <div className="mb-8 flex items-center gap-4">
                    <p className="text-muted text-lg">
                        Round {room.currentRoundIndex + 1} {game ? `/ ${game.rounds.length}` : ""}
                    </p>
                    <span className={`
                        px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide
                        ${roundType === "BUZZER" ? "bg-orange-500/20 text-orange-400 border border-orange-500/40" :
                            roundType === "MULTIPLE_CHOICE" ? "bg-blue-500/20 text-blue-400 border border-blue-500/40" :
                                roundType === "TRUE_FALSE" ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40" :
                                    roundType === "CLUE_REVEAL" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" :
                                        "bg-purple-500/20 text-purple-400 border border-purple-500/40"}
                    `}>
                        {roundType === "BUZZER" ? "🔔 Buzzer" :
                            roundType === "MULTIPLE_CHOICE" ? "📝 Risposta Multipla" :
                                roundType === "TRUE_FALSE" ? "✓✗ Vero o Falso" :
                                    roundType === "CLUE_REVEAL" ? "💡 Indizi Progressivi" :
                                        "📋 Indovina la Lista"}
                    </span>
                </div>

                {/* Question */}
                <div className="flex-1 flex flex-col items-center justify-center text-center">

                    {/* TIMER BAR */}
                    {room.timer && timeLeft !== null && room.status === "BUZZ_OPEN" && (
                        <div className="w-full max-w-4xl mb-8 animate-fade-in">
                            <div className="flex justify-between items-end mb-2">
                                <span className="text-xl font-bold text-red-400 animate-pulse">
                                    {timeLeft > 10 ? "⏳ TEMPO RIMASTE" : "⚠️ AFFRETTATI!"}
                                </span>
                                <span className="text-4xl font-mono font-black text-white">{timeLeft}s</span>
                            </div>
                            <div className="h-6 w-full bg-white/10 rounded-full overflow-hidden border border-white/20 shadow-[0_0_20px_rgba(0,0,0,0.5)]">
                                <div
                                    className={`h-full transition-all duration-100 ease-linear ${progress < 20 ? "bg-red-500 shadow-[0_0_15px_red]" :
                                        progress < 50 ? "bg-orange-500" :
                                            "bg-green-500"
                                        }`}
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {(buzzWinner || lastAnswer) && (
                        <div className="animate-fade-in mb-6">
                            {buzzWinner ? (
                                <>
                                    <p className="text-lg text-muted mb-2">HA BUZZATO!</p>
                                    <p className="text-2xl" style={{ color: buzzWinner.team.color }}>
                                        {buzzWinner.team.name}
                                    </p>
                                </>
                            ) : lastAnswer ? (
                                <>
                                    <p
                                        className="text-6xl mb-2"
                                        style={{ color: lastAnswer.correct ? "var(--secondary)" : "var(--danger)" }}
                                    >
                                        {lastAnswer.correct ? "✓" : "✗"}
                                    </p>
                                    <p className="text-3xl font-bold" style={{ color: lastAnswer.team.color }}>
                                        {lastAnswer.team.name}
                                    </p>
                                    <p className="text-xl mt-2">
                                        {lastAnswer.correct
                                            ? `+${lastAnswer.points} punti`
                                            : lastAnswer.points > 0
                                                ? `-${lastAnswer.points} punti`
                                                : "Sbagliato!"}
                                    </p>
                                </>
                            ) : null}
                        </div>
                    )}

                    {currentRound ? (
                        /* Question Display — changes by type */
                        <div className="animate-fade-in w-full max-w-4xl">
                            {/* Media (if any) — hidden for CLUE_REVEAL */}
                            {showMedia && !isClueReveal && (
                                <div className="mb-8">
                                    <MediaPlayer round={currentRound} autoplay />
                                </div>
                            )}

                            {/* Question Text — hidden for CLUE_REVEAL (it's the hidden answer) */}
                            {!isClueReveal && <p className="screen-question">{currentRound.question}</p>}

                            {/* BUZZER — Show buzzer status (not shown for CLUE_REVEAL which has its own) */}
                            {roundType === "BUZZER" && (
                                <div className="mt-12">
                                    {room.status === "BUZZ_OPEN" ? (
                                        <div className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-secondary/20 text-secondary animate-pulse">
                                            <span className="w-4 h-4 bg-secondary rounded-full" />
                                            <span className="text-2xl font-bold">BUZZER APERTO!</span>
                                        </div>
                                    ) : (
                                        <div className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-muted/20 text-muted">
                                            <span className="w-4 h-4 bg-muted rounded-full" />
                                            <span className="text-2xl font-bold">Buzzer chiuso</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* MULTIPLE CHOICE — Show options */}
                            {roundType === "MULTIPLE_CHOICE" && currentRound.options && (
                                <div className="mt-10 grid grid-cols-2 gap-4 max-w-3xl mx-auto">
                                    {currentRound.options.filter(o => o).map((option, i) => (
                                        <div
                                            key={i}
                                            className="rounded-xl p-5 text-xl font-bold text-center border-2 transition-all duration-300"
                                            style={{
                                                borderColor: MC_COLORS[i] || "#666",
                                                backgroundColor: `${MC_COLORS[i] || "#666"}22`,
                                                color: MC_COLORS[i] || "#fff",
                                            }}
                                        >
                                            {option}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* TRUE / FALSE — Show options */}
                            {roundType === "TRUE_FALSE" && (
                                <div className="mt-10 grid grid-cols-2 gap-6 max-w-2xl mx-auto">
                                    <div className="rounded-xl p-8 text-3xl font-black text-center border-2 border-green-500/50 bg-green-500/15 text-green-400">
                                        ✓ VERO
                                    </div>
                                    <div className="rounded-xl p-8 text-3xl font-black text-center border-2 border-red-500/50 bg-red-500/15 text-red-400">
                                        ✗ FALSO
                                    </div>
                                </div>
                            )}

                            {/* CLUE_REVEAL — Hidden answer + progressive clues */}
                            {isClueReveal && (
                                <div className="w-full max-w-3xl mx-auto">
                                    {/* Hidden answer placeholder */}
                                    <div className="mb-8 rounded-2xl border-2 border-amber-500/40 bg-amber-500/10 px-8 py-6 text-center">
                                        <p className="text-amber-400/60 text-sm font-bold uppercase tracking-widest mb-2">Risposta</p>
                                        <p className="text-5xl font-black text-amber-300/40 tracking-widest">????</p>
                                    </div>

                                    {/* Clues list */}
                                    {currentRound.clues && currentRound.clues.length > 0 && (
                                        <div className="grid gap-2 mb-6">
                                            {currentRound.clues.map((clue, i) => {
                                                const isRevealed = revealedClues.includes(i);
                                                return (
                                                    <div
                                                        key={i}
                                                        className={`
                                                            rounded-lg px-5 py-3 flex items-center gap-4
                                                            transition-all duration-500 ease-out
                                                            ${isRevealed
                                                                ? "bg-amber-500/20 border border-amber-500/40 animate-fade-in"
                                                                : "bg-white/5 border border-white/10"}
                                                        `}
                                                    >
                                                        <span className={`
                                                            w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0
                                                            ${isRevealed ? "bg-amber-500 text-black" : "bg-white/10 text-muted-foreground"}
                                                        `}>
                                                            {i + 1}
                                                        </span>
                                                        <span className={`
                                                            text-xl font-bold flex-1 text-left
                                                            ${isRevealed ? "text-amber-200" : "text-transparent select-none"}
                                                        `}
                                                            style={!isRevealed ? { textShadow: "0 0 12px rgba(255,200,0,0.2)" } : {}}
                                                        >
                                                            {isRevealed ? clue : "??"}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Current points */}
                                    {currentCluePoints !== null && (
                                        <div className="text-center">
                                            <span className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-amber-500/20 border border-amber-500/40">
                                                <span className="text-amber-400 text-sm font-bold uppercase tracking-wide">Punti disponibili</span>
                                                <span className="text-2xl font-black text-amber-300">{currentCluePoints}</span>
                                            </span>
                                        </div>
                                    )}

                                    {/* Buzzer status for CLUE_REVEAL */}
                                    <div className="mt-6">
                                        {room.status === "BUZZ_OPEN" ? (
                                            <div className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-secondary/20 text-secondary animate-pulse">
                                                <span className="w-4 h-4 bg-secondary rounded-full" />
                                                <span className="text-2xl font-bold">BUZZER APERTO!</span>
                                            </div>
                                        ) : (
                                            <div className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-muted/20 text-muted">
                                                <span className="w-4 h-4 bg-muted rounded-full" />
                                                <span className="text-2xl font-bold">Buzzer chiuso</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* LIST GUESSING — Show covered answer grid */}
                            {roundType === "LIST_GUESSING" && currentRound.listAnswers && (
                                <div className="mt-8 w-full max-w-3xl mx-auto">
                                    <div className="grid gap-2">
                                        {currentRound.listAnswers.map((answer, i) => {
                                            const isRevealed = room.revealedAnswers?.includes(i);
                                            // Find which team revealed this answer
                                            return (
                                                <div
                                                    key={i}
                                                    className={`
                                                        rounded-lg px-5 py-3 flex items-center gap-4
                                                        transition-all duration-500 ease-out
                                                        ${isRevealed
                                                            ? "bg-green-500/20 border border-green-500/40"
                                                            : "bg-white/5 border border-white/10"}
                                                    `}
                                                >
                                                    <span className={`
                                                        w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0
                                                        ${isRevealed ? "bg-green-500 text-white" : "bg-white/10 text-muted-foreground"}
                                                    `}>
                                                        {i + 1}
                                                    </span>
                                                    <span className={`
                                                        text-xl font-bold flex-1 text-left
                                                        ${isRevealed ? "text-white" : "text-transparent select-none"}
                                                    `}
                                                        style={!isRevealed ? { textShadow: "0 0 12px rgba(255,255,255,0.3)" } : {}}
                                                    >
                                                        {isRevealed ? answer : "??????????"}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <p className="text-muted text-sm mt-4">
                                        {room.revealedAnswers?.length || 0} / {currentRound.listAnswers.length} risposte svelate
                                    </p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <p className="text-2xl text-muted">In attesa...</p>
                    )}
                </div>
            </div>

            {/* Sidebar - Scoreboard - 25% */}
            <div className="w-80 bg-[var(--surface)] p-6 flex flex-col">
                <h3 className="text-xl font-bold mb-6">Classifica</h3>
                <div className="flex-1">
                    <Scoreboard
                        teams={room.teams}
                        highlightTeamId={buzzWinner?.team.id || lastAnswer?.team.id}
                    />
                </div>

                {/* Connection Status */}
                <div className="mt-auto pt-4 border-t border-[var(--border)]">
                    <div className="flex items-center justify-between text-sm text-muted">
                        <span>Room: {roomId}</span>
                        <span
                            className={`px-2 py-1 rounded ${isConnected ? "bg-secondary/20 text-secondary" : "bg-danger/20 text-danger"}`}
                        >
                            {isConnected ? "🟢" : "🔴"}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
