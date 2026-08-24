"use client";

import { useState, useEffect, useCallback, use, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "@/lib/useSocket";
import { Room, Round, Team, Game } from "@/types/game";
import Scoreboard from "@/components/Scoreboard";

export default function PlayerRoom({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId: rawRoomId } = use(params);
    const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase
    const router = useRouter();

    // State
    const [mounted, setMounted] = useState(false);
    const hasJoinedRoom = useRef(false);
    const [room, setRoom] = useState<Room | null>(null);
    const [game, setGame] = useState<Game | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [myTeam, setMyTeam] = useState<Team | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ team: Team } | null>(null);
    const [isTeamLocked, setIsTeamLocked] = useState(false);
    const [hasAnswered, setHasAnswered] = useState(false);
    const [answersReady, setAnswersReady] = useState(false);
    const [scoreFlash, setScoreFlash] = useState<{ points: number; positive: boolean } | null>(null);

    // FIX: Ref for current myTeam in stable callbacks (avoids stale closure without re-creating callbacks)
    const myTeamRef = useRef<Team | null>(null);
    // FIX: Clock offset for timer sync (server clock - local clock)
    const clockOffsetRef = useRef(0);

    // Join flow state (solo squadra)
    const [step, setStep] = useState<"team" | "playing">("team");
    const [newTeamName, setNewTeamName] = useState("");
    const [newTeamColor, setNewTeamColor] = useState("#ef4444");
    const [error, setError] = useState<string | null>(null);

    const COLORS = [
        "#ef4444", "#3b82f6", "#22c55e", "#f59e0b",
        "#8b5cf6", "#ec4899", "#06b6d4", "#f97316",
    ];

    // Mount check for hydration
    useEffect(() => {
        const id = setTimeout(() => setMounted(true), 0);
        return () => clearTimeout(id);
    }, []);

    // Check for existing session
    useEffect(() => {
        if (!mounted) return;

        const id = setTimeout(() => {
            try {
                const savedSession = localStorage.getItem(`team_${roomId}`);
                if (savedSession) {
                    const { teamId } = JSON.parse(savedSession) as { teamId: string };
                    if (teamId) {
                        // Team details are restored from ROOM_STATE after reconnect
                        setMyTeam(prev => prev ?? null);
                        setStep("playing");
                    }
                }
            } catch {
                // Ignore localStorage errors
            }
        }, 0);

        return () => clearTimeout(id);
    }, [mounted, roomId]);

    // FIX: keep myTeamRef in sync for stable callback access
    useEffect(() => { myTeamRef.current = myTeam; }, [myTeam]);

    // Socket connection with useSocket hook
    const { socket, isConnected, usePolling, emit } = useSocket({
        roomId: mounted ? roomId : undefined,
        onRoomState: useCallback((updatedRoom: Room) => {
            console.log("[Player] 📦 ROOM_STATE received", {
                status: updatedRoom.status,
                teams: updatedRoom.teams.length,
                buzzerOpen: updatedRoom.buzzerState?.isOpen,
            });

            // FIX: calculate clock offset for timer synchronization
            if (updatedRoom.serverTimestamp) {
                clockOffsetRef.current = updatedRoom.serverTimestamp - Date.now();
            }

            setRoom(updatedRoom);
            setError(null);

            // Determina la nostra squadra a partire dall'ID salvato (se esiste)
            // FIX: use myTeamRef.current (always current) instead of stale closure value
            let currentTeamId: string | null = myTeamRef.current?.id ?? null;
            if (!currentTeamId) {
                try {
                    const saved = localStorage.getItem(`team_${roomId}`);
                    if (saved) {
                        const session = JSON.parse(saved) as { teamId: string };
                        currentTeamId = session.teamId ?? null;
                    }
                } catch {
                    currentTeamId = null;
                }
            }

            if (currentTeamId) {
                const updatedTeam = updatedRoom.teams.find((t) => t.id === currentTeamId) ?? null;
                if (updatedTeam) {
                    setMyTeam(updatedTeam);
                    setIsTeamLocked(updatedRoom.buzzerState?.lockedTeams?.includes(updatedTeam.id) || false);
                    if (updatedRoom.answeredTeams?.includes(updatedTeam.id)) {
                        setHasAnswered(true);
                    }
                }
            }
        // FIX: removed myTeam?.id from deps — we now read from myTeamRef.current (always current, no stale closure)
        }, [roomId]),
        onEvent: useCallback((eventName: string, data: unknown) => {
            console.log(`[Player] 🎯 Event received: ${eventName}`, data);
            switch (eventName) {
                case "MY_TEAM": {
                    const payload = data as { team: Team };
                    const team = payload.team;
                    setMyTeam(team);
                    try {
                        localStorage.setItem(`team_${roomId}`, JSON.stringify({ teamId: team.id }));
                    } catch { /* Ignore */ }
                    setStep("playing");
                    break;
                }
                case "ROUND_START": {
                    const payload = data as { round: Round; roundIndex?: number; answersOpenAt?: number };
                    const round = payload.round;
                    console.log(`[Player] 📝 Setting current round: "${round.question}"`);
                    setCurrentRound(round);
                    setBuzzWinner(null);
                    setIsTeamLocked(false);
                    setHasAnswered(false);
                    // FIX: apply answersOpenAt immediately from ROUND_START payload
                    // so players see the countdown without waiting for the next ROOM_STATE
                    if (payload.answersOpenAt) {
                        setRoom(prev => prev ? { ...prev, answersOpenAt: payload.answersOpenAt } : prev);
                    }
                    break;
                }
                case "BUZZ_OPEN": {
                    console.log("[Player] 🔔 Buzzer opened!");
                    setBuzzWinner(null);
                    // FIX: immediately apply lockedTeams from payload so player knows if they can buzz
                    const buzzPayload = data as { lockedTeams?: string[] } | undefined;
                    const lockedTeams = buzzPayload && Array.isArray((buzzPayload as { lockedTeams?: string[] }).lockedTeams)
                        ? (buzzPayload as { lockedTeams: string[] }).lockedTeams
                        : [];
                    const currentTeam = myTeamRef.current;
                    if (currentTeam) {
                        setIsTeamLocked(lockedTeams.includes(currentTeam.id));
                    } else {
                        setIsTeamLocked(false);
                    }
                    break;
                }
                case "BUZZ_WINNER":
                    console.log("[Player] 🏆 Winner team:", (data as { team: Team }).team.name);
                    setBuzzWinner(data as { team: Team });
                    break;
                case "ANSWER_CORRECT":
                case "ANSWER_WRONG":
                    setBuzzWinner(null);
                    break;
                case "TEAM_LOCKED": {
                    // FIX: immediate team lock — don't wait for ROOM_STATE
                    const { teamId } = data as { teamId: string };
                    if (myTeamRef.current?.id === teamId) {
                        setIsTeamLocked(true);
                        console.log("[Player] 🔒 My team was locked");
                    }
                    break;
                }
                case "SCORE_UPDATED": {
                    // FIX: show score animation immediately when points change
                    const { teamId, points } = data as { teamId: string; points: number; newScore: number };
                    if (myTeamRef.current?.id === teamId && points !== 0) {
                        setScoreFlash({ points: Math.abs(points), positive: points > 0 });
                        setTimeout(() => setScoreFlash(null), 2000);
                    }
                    break;
                }
                case "TIMER_EXPIRED":
                    console.log("[Player] ⏰ Timer Expired");
                    if (navigator.vibrate) navigator.vibrate(200);
                    break;
                case "RECONNECT_FAILED":
                    console.error("[Player] Reconnect failed:", (data as { message: string }).message);
                    localStorage.removeItem(`team_${roomId}`);
                    setMyTeam(null);
                    setStep("team");
                    hasJoinedRoom.current = false;
                    break;
                case "ERROR":
                    console.error("Socket error:", (data as { message: string }).message);
                    setError((data as { message: string }).message);
                    break;
            }
        }, [roomId]),
    });

    useEffect(() => {
        if (!room) return;

        let cancelled = false;
        let timeoutId: ReturnType<typeof setTimeout> | null = null;

        const scheduleSetRound = (roundToSet: Round | null) => {
            timeoutId = setTimeout(() => setCurrentRound(roundToSet), 0);
        };

        if (room.status === "LOBBY") {
            if (currentRound) {
                scheduleSetRound(null);
            }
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
        };
    }, [room, game, currentRound]);

    // Timer Logic
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [progress, setProgress] = useState(100);

    useEffect(() => {
        if (!room?.timer) {
            const id = setTimeout(() => {
                setTimeLeft(null);
                setProgress(100);
            }, 0);
            return () => clearTimeout(id);
        }

        let rafId = 0;
        const updateTimer = () => {
            // FIX: use clock offset to synchronize timer across devices with different clocks
            // clockOffsetRef.current = serverClock - localClock
            // serverExpiresAt is in server time → convert to local time: expiresAt - offset
            const localNow = Date.now();
            const serverNow = localNow + clockOffsetRef.current;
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
        return () => cancelAnimationFrame(rafId);
    }, [room?.timer]);

    useEffect(() => {
        let immediateId: ReturnType<typeof setTimeout> | null = null;
        let openId: ReturnType<typeof setTimeout> | null = null;
        const scheduleSet = (value: boolean) => {
            immediateId = setTimeout(() => setAnswersReady(value), 0);
        };

        const openAt = room?.answersOpenAt;
        const roundType = currentRound?.type;
        const status = room?.status;

        // Nessun round attivo o partita finita: disabilita risposte
        if (!room || !currentRound || status === "LOBBY" || status === "GAME_END") {
            scheduleSet(false);
            return () => {
                if (immediateId) clearTimeout(immediateId);
            };
        }

        // Fallback di sicurezza:
        // se per qualche motivo il server non ha impostato answersOpenAt,
        // ma siamo in un round MC/TF attivo, permettiamo comunque di rispondere.
        if (!openAt && (roundType === "MULTIPLE_CHOICE" || roundType === "TRUE_FALSE")) {
            scheduleSet(true);
            return () => {
                if (immediateId) clearTimeout(immediateId);
            };
        }

        if (!openAt) {
            scheduleSet(false);
            return () => {
                if (immediateId) clearTimeout(immediateId);
            };
        }

        const now = Date.now();
        if (now >= openAt) {
            scheduleSet(true);
            return () => {
                if (immediateId) clearTimeout(immediateId);
            };
        }

        scheduleSet(false);
        openId = setTimeout(() => setAnswersReady(true), Math.max(0, openAt - now));

        return () => {
            if (immediateId) clearTimeout(immediateId);
            if (openId) clearTimeout(openId);
        };
    }, [room, currentRound, room?.answersOpenAt, room?.status, currentRound?.type]);

    // Auto-join/reconnect when socket connects — must join room to receive ROUND_START / ROOM_STATE
    useEffect(() => {
        if (!socket || !isConnected || !mounted || !roomId || hasJoinedRoom.current) return;

        console.log("[Player] Socket connected, attempting to join/reconnect...");

        try {
            const savedSession = localStorage.getItem(`team_${roomId}`);
            if (savedSession) {
                const session = JSON.parse(savedSession) as { teamId: string };
                console.log("[Player] Reconnecting with saved team ID:", session.teamId);
                socket.emit("RECONNECT", { roomId, teamId: session.teamId });
            } else {
                // No session: join room so we receive ROUND_START, ROOM_STATE, etc. (required before CREATE_TEAM)
                console.log("[Player] Joining room (no saved team yet)");
                socket.emit("JOIN_ROOM", { roomId });
            }
            hasJoinedRoom.current = true;
        } catch (err) {
            console.error("[Player] Error during reconnect:", err);
        }
    }, [socket, isConnected, mounted, roomId]);

    // Reset hasJoinedRoom when socket disconnects to allow re-joining on reconnect
    useEffect(() => {
        if (!isConnected && hasJoinedRoom.current) {
            console.log("[Player] Socket disconnected, will rejoin on reconnect");
            hasJoinedRoom.current = false;
        }
    }, [isConnected]);

    const canSend = isConnected || usePolling;

    const createTeam = useCallback(async () => {
        if (!newTeamName.trim() || !canSend) return;
        await emit("CREATE_TEAM", {
            roomId,
            teamName: newTeamName.trim(),
            color: newTeamColor,
        });
        // Il server assocerà la squadra a questo socket; aggiorneremo myTeam da ROOM_STATE
        setStep("playing");
    }, [emit, newTeamName, newTeamColor, roomId, canSend]);

    const joinTeam = useCallback(async (teamId: string) => {
        if (!canSend) return;
        await emit("JOIN_TEAM", { roomId, teamId });
        try {
            localStorage.setItem(`team_${roomId}`, JSON.stringify({ teamId }));
        } catch { /* Ignore */ }
        setStep("playing");
    }, [emit, roomId, canSend]);

    const handleBuzz = useCallback(async () => {
        if (!myTeam || !canSend) return;
        await emit("BUZZ", { roomId, teamId: myTeam.id });
    }, [emit, myTeam, roomId, canSend]);

    // Don't render until mounted
    if (!mounted) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="text-center">
                    <div className="text-4xl mb-4 animate-bounce">🎮</div>
                </div>
            </div>
        );
    }

    // Error state
    if (error) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6 bg-background">
                <div className="card w-full max-w-md text-center border-danger/50 bg-danger/5">
                    <p className="text-4xl mb-4">❌</p>
                    <h1 className="text-xl font-bold mb-2 text-danger">Errore di connessione</h1>
                    <p className="text-muted-foreground mb-6 text-sm">{error}</p>
                    <button onClick={() => window.location.reload()} className="btn btn-outline w-full">
                        Riprova
                    </button>
                    <button onClick={() => router.push("/play")} className="btn btn-ghost text-sm mt-2 w-full">
                        Esci
                    </button>
                </div>
            </div>
        );
    }

    // Team Selection Screen (prima schermata)
    if (step === "team") {
        return (
            <div className="min-h-screen p-6 bg-background flex flex-col items-center">
                <div className="w-full max-w-md animate-fade-in pb-10">
                    <h2 className="text-2xl font-bold text-center mb-8">Scegli la tua squadra</h2>

                    {/* Create New Team */}
                    <div className="card glass mb-8 p-5">
                        <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">
                            Crea Nuova Squadra
                        </h3>
                        <div className="flex gap-2 mb-4">
                            <input
                                type="text"
                                placeholder="Nome squadra..."
                                className="input flex-1 bg-black/20"
                                value={newTeamName}
                                onChange={(e) => setNewTeamName(e.target.value)}
                            />
                            <div
                                className="w-12 h-12 rounded-lg shrink-0 border-2 border-white/10"
                                style={{ backgroundColor: newTeamColor }}
                            />
                        </div>

                        <div className="flex gap-2 mb-4 overflow-x-auto pb-2 no-scrollbar">
                            {COLORS.map((color) => (
                                <button
                                    key={color}
                                    onClick={() => setNewTeamColor(color)}
                                    className="w-8 h-8 rounded-full transition-transform shrink-0"
                                    style={{
                                        backgroundColor: color,
                                        transform: newTeamColor === color ? "scale(1.2)" : "scale(1)",
                                        boxShadow: newTeamColor === color ? "0 0 0 2px white" : "none",
                                    }}
                                />
                            ))}
                        </div>
                        <button
                            onClick={createTeam}
                            disabled={!newTeamName.trim() || !canSend}
                            className="btn btn-primary w-full shadow-lg shadow-primary/20"
                        >
                            Crea e Unisciti
                        </button>
                    </div>

                    {/* Existing Teams */}
                    {room && room.teams.length > 0 && (
                        <div>
                            <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground text-center">
                                Oppure unisciti a...
                            </h3>
                            <div className="grid gap-3">
                                {room.teams.map((team) => (
                                    <button
                                        key={team.id}
                                        onClick={() => joinTeam(team.id)}
                                        disabled={!canSend}
                                        className="btn btn-outline justify-between p-4 h-auto group hover:border-primary/50 bg-surface/50 disabled:opacity-60"
                                        style={{ borderColor: team.color }}
                                    >
                                        <span className="font-bold text-lg">{team.name}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">
                                                1 telefono per squadra
                                            </span>
                                            <span
                                                className="w-3 h-3 rounded-full"
                                                style={{ backgroundColor: team.color }}
                                            />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Game Screen
    const isBuzzOpen = room?.status === "BUZZ_OPEN" && room.buzzerState?.isOpen;
    const hasBuzzWinner = !!buzzWinner;
    const canBuzz = isBuzzOpen && !isTeamLocked && !hasBuzzWinner && canSend;
    const isLobby = !room || room.status === "LOBBY";
    const isGameEnd = room?.status === "GAME_END";
    const roundType = currentRound?.type || "BUZZER";
    const isImageSlide = roundType === "IMAGE_SLIDE";
    const isClueReveal = roundType === "CLUE_REVEAL";

    const handleSubmitAnswer = async (answer: string) => {
        if (!myTeam || hasAnswered || !canSend || !answersReady) return;
        setHasAnswered(true);
        await emit("SUBMIT_ANSWER", { roomId, teamId: myTeam.id, answer });
    };

    return (
        <div
            className="flex flex-col bg-background"
            style={{
                height: "100dvh",
                minHeight: "100dvh",
                maxHeight: "100dvh",
                overflow: "hidden",
                touchAction: "none"
            }}
        >
            {/* FIX: Reconnecting banner — shown when socket drops so player knows the issue */}
            {!isConnected && (
                <div className="shrink-0 bg-yellow-500/20 border-b border-yellow-500/30 px-4 py-1.5 flex items-center justify-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                    <span className="text-yellow-400 text-xs font-medium">Riconnessione in corso...</span>
                </div>
            )}

            {/* Header */}
            <header className="shrink-0 bg-surface/90 backdrop-blur-sm border-b border-white/5 px-4 py-2">
                <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                        <h2 className="font-bold text-base truncate" style={{ color: myTeam?.color }}>
                            {myTeam?.name ?? "Scegli una squadra"}
                        </h2>
                    </div>
                    <div className="text-right shrink-0 ml-4 relative">
                        <span className="block text-2xl font-mono font-black leading-none">
                            {myTeam?.score ?? 0}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Punti</span>
                        {/* FIX: Score flash animation when points change */}
                        {scoreFlash && (
                            <span
                                className="absolute -top-4 right-0 text-sm font-black animate-fade-in pointer-events-none"
                                style={{ color: scoreFlash.positive ? "#22c55e" : "#ef4444" }}
                            >
                                {scoreFlash.positive ? "+" : "-"}{scoreFlash.points}
                            </span>
                        )}
                    </div>
                </div>
            </header>

            {/* Scoreboard */}
            {room && room.teams.length > 0 && (
                <div className="shrink-0 px-3 py-2 bg-background/50">
                    <Scoreboard teams={room.teams} compact highlightTeamId={myTeam?.id} />
                </div>
            )}

            {/* Question Area (always visible) */}
            <div className="shrink-0 px-4 py-3 text-center">
                {isGameEnd ? (
                    <div className="py-2">
                        <span className="text-3xl">🏆</span>
                        <p className="text-lg font-bold mt-1">Fine Partita!</p>
                    </div>
                ) : room?.status === "LOBBY" ? (
                    <div className="py-2">
                        <span className="text-2xl animate-pulse">⏳</span>
                        <p className="text-sm text-muted-foreground mt-1">In attesa del Master...</p>
                    </div>
                ) : (
                    <div>
                        {/* Round Type Badge */}
                        <div className={`
                            inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide mb-2
                            ${isImageSlide ? "bg-pink-500/20 text-pink-400 border border-pink-500/40" :
                                isClueReveal ? (canBuzz ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" :
                                    isTeamLocked ? "bg-red-500/20 text-red-400 border border-red-500/40" :
                                        "bg-amber-500/10 text-amber-400/60 border border-amber-500/20") :
                                    roundType === "BUZZER" ? (canBuzz ? "bg-green-500/20 text-green-400 border border-green-500/40" :
                                        isTeamLocked ? "bg-red-500/20 text-red-400 border border-red-500/40" :
                                            "bg-white/5 text-muted-foreground border border-white/10") :
                                        roundType === "LIST_GUESSING" ? "bg-purple-500/20 text-purple-400 border border-purple-500/40" :
                                            "bg-blue-500/20 text-blue-400 border border-blue-500/40"}
                        `}>
                            {isImageSlide ? "SLIDE" :
                                isClueReveal ? (canBuzz ? "BUZZER APERTO!" : isTeamLocked ? "BLOCCATO" : "INDIZI IN CORSO") :
                                    roundType === "BUZZER" ? (canBuzz ? "BUZZER APERTO!" : isTeamLocked ? "BLOCCATO" : "ATTENDI") :
                                        roundType === "MULTIPLE_CHOICE" ? "RISPOSTA MULTIPLA" :
                                            roundType === "TRUE_FALSE" ? "VERO O FALSO" :
                                                "INDOVINA LA LISTA"}
                        </div>

                        {/* Question — hidden for CLUE_REVEAL (it's the hidden answer!) and IMAGE_SLIDE */}
                        {currentRound && !isClueReveal && !isImageSlide && (
                            <p className="text-base font-medium leading-snug mt-2 line-clamp-4">
                                {currentRound.question}
                            </p>
                        )}
                        {/* CLUE_REVEAL: show instruction instead of question */}
                        {currentRound && isClueReveal && (
                            <p className="text-sm text-amber-400/80 mt-2">
                                Indovina la risposta! Guarda lo schermo per gli indizi.
                            </p>
                        )}
                        {/* IMAGE_SLIDE: show instruction */}
                        {currentRound && isImageSlide && (
                            <p className="text-sm text-pink-400/80 mt-2">
                                Guarda lo schermo!
                            </p>
                        )}
                    </div>
                )}
            </div>

            {/* Main Interaction Area */}
            <main className="flex-1 min-h-0 flex items-stretch p-3 flex-col">

                {/* TIMER BAR - Player View */}
                {room?.timer && room.status === "BUZZ_OPEN" && (
                    <div className="w-full mb-3 shrink-0">
                        <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-white transition-all duration-100 ease-linear"
                                style={{
                                    width: `${progress}%`,
                                    backgroundColor: timeLeft !== null && timeLeft <= 5 ? "#ef4444" : "#22c55e"
                                }}
                            />
                        </div>
                        <div className="text-center mt-1">
                            <span className="text-xs font-mono font-bold text-muted-foreground">
                                {timeLeft ?? 0}s
                            </span>
                        </div>
                    </div>
                )}

                <div className="w-full flex-1 flex flex-col items-center justify-center gap-3">

                    {/* BUZZER TYPE */}
                    {roundType === "BUZZER" && (
                        <button
                            className={`
                                w-full h-full max-h-[300px] rounded-3xl font-black text-2xl uppercase tracking-wider
                                flex flex-col items-center justify-center gap-2
                                transition-all duration-150 active:scale-95
                                ${hasBuzzWinner
                                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30"
                                    : canBuzz
                                        ? "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-[0_8px_0_#991b1b] active:shadow-none active:translate-y-2"
                                        : "bg-surface border border-white/10 text-muted-foreground cursor-not-allowed"
                                }
                            `}
                            onClick={canBuzz ? handleBuzz : undefined}
                            disabled={!canBuzz || isGameEnd}
                        >
                            {hasBuzzWinner ? (
                                <>
                                    <span className="text-4xl">🔒</span>
                                    <span>PRESO!</span>
                                    {buzzWinner?.team.name && (
                                        <span className="text-sm font-medium opacity-80 mt-1"
                                            style={{ color: buzzWinner.team.color }}>
                                            {buzzWinner.team.name}
                                        </span>
                                    )}
                                </>
                            ) : canBuzz ? (
                                <>
                                    <span className="text-5xl">🚨</span>
                                    <span>PREMI!</span>
                                </>
                            ) : (
                                <>
                                    <span className="text-3xl opacity-50">⏳</span>
                                    <span className="text-lg">Attendi...</span>
                                </>
                            )}
                        </button>
                    )}

                    {/* MULTIPLE CHOICE */}
                    {!isLobby && !isGameEnd && roundType === "MULTIPLE_CHOICE" && currentRound?.options && (
                        <>
                            {!answersReady && (
                                <div className="w-full max-w-md text-center text-muted-foreground mb-2">
                                    <div className="text-3xl mb-1">⏳</div>
                                    <p className="text-xs">Le risposte si stanno aprendo...</p>
                                </div>
                            )}
                            <div className="w-full grid grid-cols-2 gap-3 max-h-[300px]">
                                {currentRound.options.filter(o => o).map((option, i) => (
                                    <button
                                        key={i}
                                        onClick={() => handleSubmitAnswer(option)}
                                        disabled={
                                            isGameEnd ||
                                            room?.status === "SCORING" ||
                                            hasAnswered ||
                                            !canSend ||
                                            !answersReady
                                        }
                                        className={`
                                            rounded-2xl p-4 font-bold text-lg text-center
                                            transition-all duration-150 active:scale-95
                                            border-2 flex items-center justify-center
                                            ${
                                                room?.status === "SCORING" || hasAnswered || !answersReady
                                                    ? "bg-surface/50 border-white/10 text-muted-foreground opacity-50 cursor-not-allowed"
                                                    : i === 0
                                                        ? "bg-red-500/20 border-red-500/50 text-red-300 hover:bg-red-500/30 active:bg-red-500/40"
                                                        : i === 1
                                                            ? "bg-blue-500/20 border-blue-500/50 text-blue-300 hover:bg-blue-500/30 active:bg-blue-500/40"
                                                            : i === 2
                                                                ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-300 hover:bg-yellow-500/30 active:bg-yellow-500/40"
                                                                : "bg-green-500/20 border-green-500/50 text-green-300 hover:bg-green-500/30 active:bg-green-500/40"
                                            }
                                        `}
                                    >
                                        {option}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}

                    {/* TRUE / FALSE */}
                    {!isLobby && !isGameEnd && roundType === "TRUE_FALSE" && (
                        <>
                            {!answersReady && (
                                <div className="w-full max-w-md text-center text-muted-foreground mb-2">
                                    <div className="text-3xl mb-1">⏳</div>
                                    <p className="text-xs">Le risposte si stanno aprendo...</p>
                                </div>
                            )}
                            <div className="w-full grid grid-cols-2 gap-4 max-h-[300px]">
                                <button
                                    onClick={() => handleSubmitAnswer("Vero")}
                                    disabled={
                                        isGameEnd ||
                                        room?.status === "SCORING" ||
                                        hasAnswered ||
                                        !canSend ||
                                        !answersReady
                                    }
                                    className={`
                                        rounded-3xl p-6 font-black text-2xl uppercase tracking-wider
                                        transition-all duration-150 active:scale-95
                                        flex items-center justify-center
                                        ${
                                            room?.status === "SCORING" || hasAnswered || !answersReady
                                                ? "bg-surface/50 border border-white/10 text-muted-foreground opacity-50 cursor-not-allowed"
                                                : "bg-gradient-to-b from-green-500 to-green-700 text-white shadow-[0_6px_0_#166534] active:shadow-none active:translate-y-1"
                                        }
                                    `}
                                >
                                    {hasAnswered && !room?.status.includes("SCORING") ? "⏳" : "✓ VERO"}
                                </button>
                                <button
                                    onClick={() => handleSubmitAnswer("Falso")}
                                    disabled={
                                        isGameEnd ||
                                        room?.status === "SCORING" ||
                                        hasAnswered ||
                                        !canSend ||
                                        !answersReady
                                    }
                                    className={`
                                        rounded-3xl p-6 font-black text-2xl uppercase tracking-wider
                                        transition-all duration-150 active:scale-95
                                        flex items-center justify-center
                                        ${
                                            room?.status === "SCORING" || hasAnswered || !answersReady
                                                ? "bg-surface/50 border border-white/10 text-muted-foreground opacity-50 cursor-not-allowed"
                                                : "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-[0_6px_0_#991b1b] active:shadow-none active:translate-y-1"
                                        }
                                    `}
                                >
                                    {hasAnswered && !room?.status.includes("SCORING") ? "⏳" : "✗ FALSO"}
                                </button>
                            </div>
                        </>
                    )}

                    {/* LIST GUESSING — Player only sees the question, no controls */}
                    {!isLobby && !isGameEnd && roundType === "LIST_GUESSING" && (
                        <div className="w-full flex flex-col items-center justify-center text-center px-4">
                            <span className="text-5xl mb-4">🎤</span>
                            <p className="text-lg text-muted-foreground">
                                Rispondi a voce! Il Master confermerà la tua risposta.
                            </p>
                            <div className="mt-4 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-400 text-sm">
                                {currentRound?.listAnswers?.length || "?"} risposte da indovinare
                            </div>
                        </div>
                    )}

                    {/* IMAGE_SLIDE — Just watch the screen */}
                    {!isLobby && !isGameEnd && isImageSlide && (
                        <div className="w-full flex flex-col items-center justify-center text-center px-4">
                            <span className="text-6xl mb-4">📺</span>
                            <p className="text-lg text-muted-foreground">
                                Guarda lo schermo!
                            </p>
                            <p className="text-sm text-pink-400/60 mt-2">
                                Il Master avanzerà al prossimo round.
                            </p>
                        </div>
                    )}

                    {/* CLUE_REVEAL — Buzz to answer */}
                    {!isLobby && !isGameEnd && isClueReveal && (
                        <button
                            className={`
                                w-full h-full max-h-[300px] rounded-3xl font-black text-2xl uppercase tracking-wider
                                flex flex-col items-center justify-center gap-2
                                transition-all duration-150 active:scale-95
                                ${hasBuzzWinner
                                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30"
                                    : canBuzz
                                        ? "bg-gradient-to-b from-amber-500 to-amber-700 text-white shadow-[0_8px_0_#92400e] active:shadow-none active:translate-y-2"
                                        : "bg-surface border border-white/10 text-muted-foreground cursor-not-allowed"
                                }
                            `}
                            onClick={canBuzz ? handleBuzz : undefined}
                            disabled={!canBuzz || isGameEnd}
                        >
                            {hasBuzzWinner ? (
                                <>
                                    <span className="text-4xl">🔒</span>
                                    <span>PRESO!</span>
                                    {buzzWinner?.team.name && (
                                        <span className="text-sm font-medium opacity-80 mt-1"
                                            style={{ color: buzzWinner.team.color }}>
                                            {buzzWinner.team.name}
                                        </span>
                                    )}
                                </>
                            ) : canBuzz ? (
                                <>
                                    <span className="text-5xl">💡</span>
                                    <span>SO LA RISPOSTA!</span>
                                </>
                            ) : (
                                <>
                                    <span className="text-3xl opacity-50">👁️</span>
                                    <span className="text-lg">Guarda gli indizi...</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </main>
        </div>
    );
}
