"use client";

import { useState, useEffect, useCallback, use, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "@/lib/useSocket";
import { Room, Round, Player, Team } from "@/types/game";
import BuzzButton from "@/components/BuzzButton";
import Scoreboard from "@/components/Scoreboard";

export default function PlayerRoom({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId: rawRoomId } = use(params);
    const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase
    const router = useRouter();

    // State
    const [mounted, setMounted] = useState(false);
    const hasJoinedRoom = useRef(false);
    const [room, setRoom] = useState<Room | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [player, setPlayer] = useState<Player | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ player: Player; team: Team } | null>(null);
    const [myTeam, setMyTeam] = useState<Team | null>(null);
    const [isTeamLocked, setIsTeamLocked] = useState(false);
    const [hasAnswered, setHasAnswered] = useState(false);

    // Join flow state
    const [step, setStep] = useState<"name" | "team" | "playing">("name");
    const [playerName, setPlayerName] = useState("");
    const [newTeamName, setNewTeamName] = useState("");
    const [newTeamColor, setNewTeamColor] = useState("#ef4444");
    const [error, setError] = useState<string | null>(null);

    const COLORS = [
        "#ef4444", "#3b82f6", "#22c55e", "#f59e0b",
        "#8b5cf6", "#ec4899", "#06b6d4", "#f97316",
    ];

    // Mount check for hydration
    useEffect(() => {
        setMounted(true);
    }, []);

    // Check for existing session
    useEffect(() => {
        if (!mounted) return;

        try {
            const savedSession = localStorage.getItem(`player_${roomId}`);
            if (savedSession) {
                const session = JSON.parse(savedSession);
                setPlayer(session.player);
                setStep("playing");
            }
        } catch {
            // Ignore localStorage errors
        }
    }, [mounted, roomId]);

    // Socket connection with useSocket hook
    const { socket, isConnected } = useSocket({
        roomId: mounted ? roomId : undefined,
        onRoomState: useCallback((updatedRoom: Room) => {
            console.log("[Player] 📦 ROOM_STATE received", {
                status: updatedRoom.status,
                players: updatedRoom.players.length,
                buzzerOpen: updatedRoom.buzzerState?.isOpen,
            });
            setRoom(updatedRoom);
            setError(null);

            // Update player data from room state
            const currentPlayer = player || (() => {
                try {
                    const saved = localStorage.getItem(`player_${roomId}`);
                    return saved ? JSON.parse(saved).player : null;
                } catch {
                    return null;
                }
            })();

            if (currentPlayer && updatedRoom.players) {
                const updatedPlayer = updatedRoom.players.find((p) => p.id === currentPlayer.id);
                if (updatedPlayer) {
                    setPlayer(updatedPlayer);
                    const team = updatedRoom.teams.find((t) => t.id === updatedPlayer.teamId);
                    setMyTeam(team || null);
                    setIsTeamLocked(updatedRoom.buzzerState?.lockedTeams?.includes(updatedPlayer.teamId) || false);

                    if (updatedRoom.answeredPlayers?.includes(updatedPlayer.id)) {
                        setHasAnswered(true);
                    }
                }
            }
        }, [player, roomId]),
        onEvent: useCallback((eventName: string, data: unknown) => {
            console.log(`[Player] 🎯 Event received: ${eventName}`, data);
            switch (eventName) {
                case "ROUND_START":
                    const round = (data as { round: Round }).round;
                    console.log(`[Player] 📝 Setting current round: "${round.question}"`);
                    setCurrentRound(round);
                    setBuzzWinner(null);
                    setIsTeamLocked(false);
                    setHasAnswered(false);
                    break;
                case "BUZZ_OPEN":
                    console.log("[Player] 🔔 Buzzer opened!");
                    setBuzzWinner(null);
                    break;
                case "BUZZ_WINNER":
                    console.log("[Player] 🏆 Winner:", (data as { player: Player; team: Team }).player.name);
                    setBuzzWinner(data as { player: Player; team: Team });
                    break;
                case "ANSWER_CORRECT":
                case "ANSWER_WRONG":
                    setBuzzWinner(null);
                    break;
                case "TIMER_EXPIRED":
                    console.log("[Player] ⏰ Timer Expired");
                    // Optional: Visual feedback or vibration
                    if (navigator.vibrate) navigator.vibrate(200);
                    break;
                case "RECONNECT_FAILED":
                    console.error("[Player] Reconnect failed:", (data as { message: string }).message);
                    localStorage.removeItem(`player_${roomId}`);
                    setPlayer(null);
                    setStep("name");
                    hasJoinedRoom.current = false;
                    break;
                case "ERROR":
                    console.error("Socket error:", (data as { message: string }).message);
                    setError((data as { message: string }).message);
                    break;
            }
        }, []),
    });

    // Timer Logic
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [progress, setProgress] = useState(100);

    useEffect(() => {
        if (!room?.timer) {
            setTimeLeft(null);
            setProgress(100);
            return;
        }

        const updateTimer = () => {
            const now = Date.now();
            const remaining = Math.max(0, Math.ceil((room.timer!.expiresAt - now) / 1000));
            const totalDuration = room.timer!.duration * 1000;
            const elapsed = totalDuration - (room.timer!.expiresAt - now);
            const pct = Math.max(0, Math.min(100, (1 - elapsed / totalDuration) * 100));

            setTimeLeft(remaining);
            setProgress(pct);

            if (remaining > 0) {
                requestAnimationFrame(updateTimer);
            }
        };

        requestAnimationFrame(updateTimer);
    }, [room?.timer]);

    // Auto-join/reconnect when socket connects
    useEffect(() => {
        if (!socket || !isConnected || !mounted || !roomId || hasJoinedRoom.current) return;

        console.log("[Player] Socket connected, attempting to join/reconnect...");

        try {
            const savedSession = localStorage.getItem(`player_${roomId}`);
            if (savedSession) {
                const session = JSON.parse(savedSession);
                console.log("[Player] Reconnecting with saved player ID:", session.player.id);
                socket.emit("RECONNECT", { roomId, playerId: session.player.id });
            } else {
                console.log("[Player] No saved session, waiting for user to join");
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

    const joinRoom = useCallback(() => {
        if (!socket || !playerName.trim()) return;

        console.log("[Player] Joining room with name:", playerName.trim());
        socket.emit("JOIN_ROOM", { roomId, playerName: playerName.trim() });
        hasJoinedRoom.current = true;

        socket.once("ROOM_STATE", (roomData: Room) => {
            const newPlayer = roomData.players.find((p) => p.name === playerName.trim());
            if (newPlayer) {
                console.log("[Player] Successfully joined, player ID:", newPlayer.id);
                setPlayer(newPlayer);
                try {
                    localStorage.setItem(`player_${roomId}`, JSON.stringify({ player: newPlayer }));
                } catch { /* Ignore */ }
                setStep("team");
                setRoom(roomData);
            }
        });
    }, [socket, playerName, roomId]);

    const createTeam = useCallback(() => {
        if (!socket || !newTeamName.trim()) return;
        socket.emit("CREATE_TEAM", { roomId, teamName: newTeamName.trim(), color: newTeamColor });
        setStep("playing");
    }, [socket, newTeamName, newTeamColor, roomId]);

    const joinTeam = useCallback((teamId: string) => {
        if (!socket) return;
        socket.emit("JOIN_TEAM", { roomId, teamId });
        setStep("playing");
    }, [socket, roomId]);

    const handleBuzz = useCallback(() => {
        if (!socket || !player) return;
        socket.emit("BUZZ", { roomId, playerId: player.id });
    }, [socket, player, roomId]);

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

    // Name Entry Screen
    if (step === "name") {
        return (
            <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-background via-background to-primary/5">
                <div className="w-full max-w-md animate-fade-in">
                    <div className="text-center mb-8">
                        <span className="inline-block px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono text-muted-foreground mb-4">
                            ROOM: {roomId}
                        </span>
                        <h1 className="text-3xl font-bold">Chi sei?</h1>
                    </div>

                    <div className="card glass">
                        <input
                            type="text"
                            placeholder="Il tuo nome..."
                            className="input mb-4 text-center text-xl h-14 bg-black/20"
                            value={playerName}
                            onChange={(e) => setPlayerName(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && joinRoom()}
                            autoFocus
                        />

                        <button
                            onClick={joinRoom}
                            disabled={!playerName.trim() || !isConnected}
                            className="btn btn-primary w-full h-12 text-lg font-bold"
                        >
                            {isConnected ? "Continua →" : "Connessione..."}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Team Selection Screen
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
                            disabled={!newTeamName.trim()}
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
                                        className="btn btn-outline justify-between p-4 h-auto group hover:border-primary/50 bg-surface/50"
                                        style={{ borderColor: team.color }}
                                    >
                                        <span className="font-bold text-lg">{team.name}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">
                                                {room.players.filter(p => p.teamId === team.id).length} giocatori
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
    const canBuzz = isBuzzOpen && !isTeamLocked && !hasBuzzWinner;
    const isGameEnd = room?.status === "GAME_END";
    const roundType = currentRound?.type || "BUZZER";

    const handleSubmitAnswer = (answer: string) => {
        if (!socket || !player || hasAnswered) return;
        setHasAnswered(true);
        socket.emit("SUBMIT_ANSWER", { roomId, playerId: player.id, answer });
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
            {/* Header */}
            <header className="shrink-0 bg-surface/90 backdrop-blur-sm border-b border-white/5 px-4 py-2">
                <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1">
                        <h2 className="font-bold text-base truncate">{player?.name}</h2>
                        {myTeam && (
                            <p className="text-xs font-medium truncate" style={{ color: myTeam.color }}>
                                {myTeam.name}
                            </p>
                        )}
                    </div>
                    <div className="text-right shrink-0 ml-4">
                        <span className="block text-2xl font-mono font-black leading-none">
                            {myTeam?.score ?? 0}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Punti</span>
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
                            ${roundType === "BUZZER" ? (canBuzz ? "bg-green-500/20 text-green-400 border border-green-500/40" :
                                isTeamLocked ? "bg-red-500/20 text-red-400 border border-red-500/40" :
                                    "bg-white/5 text-muted-foreground border border-white/10") :
                                roundType === "LIST_GUESSING" ? "bg-purple-500/20 text-purple-400 border border-purple-500/40" :
                                    "bg-blue-500/20 text-blue-400 border border-blue-500/40"}
                        `}>
                            {roundType === "BUZZER" ? (canBuzz ? "BUZZER APERTO!" : isTeamLocked ? "BLOCCATO" : "ATTENDI") :
                                roundType === "MULTIPLE_CHOICE" ? "RISPOSTA MULTIPLA" :
                                    roundType === "TRUE_FALSE" ? "VERO O FALSO" :
                                        "INDOVINA LA LISTA"}
                        </div>

                        {/* Question (ALWAYS shown for all types) */}
                        {currentRound && (
                            <p className="text-base font-medium leading-snug mt-2 line-clamp-4">
                                {currentRound.question}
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
                                    width: `${Math.max(0, Math.min(100, (1 - (Date.now() - (room.timer.expiresAt - room.timer.duration * 1000)) / (room.timer.duration * 1000)) * 100))}%`,
                                    backgroundColor: (room.timer.expiresAt - Date.now()) < 5000 ? "#ef4444" : "#22c55e"
                                }}
                            />
                        </div>
                        <div className="text-center mt-1">
                            <span className="text-xs font-mono font-bold text-muted-foreground">
                                {Math.max(0, Math.ceil((room.timer.expiresAt - Date.now()) / 1000))}s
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
                                    {buzzWinner?.player.name && (
                                        <span className="text-sm font-medium opacity-80 mt-1">{buzzWinner.player.name}</span>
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
                    {roundType === "MULTIPLE_CHOICE" && currentRound?.options && (
                        <div className="w-full grid grid-cols-2 gap-3 max-h-[300px]">
                            {currentRound.options.filter(o => o).map((option, i) => (
                                <button
                                    key={i}
                                    onClick={() => handleSubmitAnswer(option)}
                                    disabled={isGameEnd || room?.status === "SCORING" || hasAnswered}
                                    className={`
                                        rounded-2xl p-4 font-bold text-lg text-center
                                        transition-all duration-150 active:scale-95
                                        border-2 flex items-center justify-center
                                        ${room?.status === "SCORING" || hasAnswered
                                            ? "bg-surface/50 border-white/10 text-muted-foreground opacity-50 cursor-not-allowed"
                                            : i === 0 ? "bg-red-500/20 border-red-500/50 text-red-300 hover:bg-red-500/30 active:bg-red-500/40"
                                                : i === 1 ? "bg-blue-500/20 border-blue-500/50 text-blue-300 hover:bg-blue-500/30 active:bg-blue-500/40"
                                                    : i === 2 ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-300 hover:bg-yellow-500/30 active:bg-yellow-500/40"
                                                        : "bg-green-500/20 border-green-500/50 text-green-300 hover:bg-green-500/30 active:bg-green-500/40"
                                        }
                                    `}
                                >
                                    {option}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* TRUE / FALSE */}
                    {roundType === "TRUE_FALSE" && (
                        <div className="w-full grid grid-cols-2 gap-4 max-h-[300px]">
                            <button
                                onClick={() => handleSubmitAnswer("Vero")}
                                disabled={isGameEnd || room?.status === "SCORING" || hasAnswered}
                                className={`
                                    rounded-3xl p-6 font-black text-2xl uppercase tracking-wider
                                    transition-all duration-150 active:scale-95
                                    flex items-center justify-center
                                    ${room?.status === "SCORING" || hasAnswered
                                        ? "bg-surface/50 border border-white/10 text-muted-foreground opacity-50 cursor-not-allowed"
                                        : "bg-gradient-to-b from-green-500 to-green-700 text-white shadow-[0_6px_0_#166534] active:shadow-none active:translate-y-1"}
                                `}
                            >
                                {hasAnswered && !room?.status.includes("SCORING") ? "⏳" : "✓ VERO"}
                            </button>
                            <button
                                onClick={() => handleSubmitAnswer("Falso")}
                                disabled={isGameEnd || room?.status === "SCORING" || hasAnswered}
                                className={`
                                    rounded-3xl p-6 font-black text-2xl uppercase tracking-wider
                                    transition-all duration-150 active:scale-95
                                    flex items-center justify-center
                                    ${room?.status === "SCORING" || hasAnswered
                                        ? "bg-surface/50 border border-white/10 text-muted-foreground opacity-50 cursor-not-allowed"
                                        : "bg-gradient-to-b from-red-500 to-red-700 text-white shadow-[0_6px_0_#991b1b] active:shadow-none active:translate-y-1"}
                                `}
                            >
                                {hasAnswered && !room?.status.includes("SCORING") ? "⏳" : "✗ FALSO"}
                            </button>
                        </div>
                    )}

                    {/* LIST GUESSING — Player only sees the question, no controls */}
                    {roundType === "LIST_GUESSING" && (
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
                </div>
            </main>
        </div>
    );
}
