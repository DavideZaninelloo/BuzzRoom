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
    const hasReconnected = useRef(false);
    const [room, setRoom] = useState<Room | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [player, setPlayer] = useState<Player | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ player: Player; team: Team } | null>(null);
    const [myTeam, setMyTeam] = useState<Team | null>(null);
    const [isTeamLocked, setIsTeamLocked] = useState(false);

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
            setRoom(updatedRoom);
            setError(null);

            if (player && updatedRoom.players) {
                const updatedPlayer = updatedRoom.players.find((p) => p.id === player.id);
                if (updatedPlayer) {
                    setPlayer(updatedPlayer);
                    const team = updatedRoom.teams.find((t) => t.id === updatedPlayer.teamId);
                    setMyTeam(team || null);
                    setIsTeamLocked(updatedRoom.buzzerState?.lockedTeams?.includes(updatedPlayer.teamId) || false);
                }
            }
        }, [player]),
        onEvent: useCallback((eventName: string, data: unknown) => {
            console.log(`[Player] 🎯 Event received: ${eventName}`, data);
            switch (eventName) {
                case "ROUND_START":
                    const round = (data as { round: Round }).round;
                    console.log(`[Player] 📝 Setting current round: "${round.question}"`);
                    setCurrentRound(round);
                    setBuzzWinner(null);
                    setIsTeamLocked(false);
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
                case "ERROR":
                    console.error("Socket error:", (data as { message: string }).message);
                    setError((data as { message: string }).message);
                    break;
            }
        }, []),
    });

    // Handle reconnection
    useEffect(() => {
        if (!socket || !mounted || !roomId || hasReconnected.current) return;

        try {
            const savedSession = localStorage.getItem(`player_${roomId}`);
            if (savedSession) {
                const session = JSON.parse(savedSession);
                console.log("[Player] Attempting reconnect for saved session:", session.player.id);
                socket.emit("RECONNECT", { roomId, playerId: session.player.id });
                hasReconnected.current = true;
            } else {
                // No saved session, reset to name entry
                console.log("[Player] No saved session found, resetting to name entry");
                setStep("name");
                hasReconnected.current = true;
            }
        } catch (err) {
            console.error("[Player] Error during reconnect:", err);
            // On error, reset to name entry
            setStep("name");
        }
    }, [socket, mounted, roomId]);

    const joinRoom = useCallback(() => {
        if (!socket || !playerName.trim()) return;

        socket.emit("JOIN_ROOM", { roomId, playerName: playerName.trim() });

        socket.once("ROOM_STATE", (roomData: Room) => {
            const newPlayer = roomData.players.find((p) => p.name === playerName.trim());
            if (newPlayer) {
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

    // Debug state
    console.log("[Player] 🎮 Current state:", {
        roomStatus: room?.status,
        buzzerIsOpen: room?.buzzerState?.isOpen,
        currentRound: currentRound?.question || "none",
        myTeam: myTeam?.name || "none",
        isBuzzOpen,
        canBuzz,
        isTeamLocked,
    });

    return (
        <div
            className="flex flex-col bg-background fixed inset-0"
            style={{ height: "100dvh", maxHeight: "100dvh", overflow: "hidden" }}
        >
            {/* 1. Header & Scoreboard - Compact layout */}
            <div className="flex-none bg-surface/80 backdrop-blur-md border-b border-white/5 pt-safe-top">
                <div className="px-4 py-3 flex items-center justify-between">
                    <div>
                        <h2 className="font-bold text-lg leading-none">{player?.name}</h2>
                        {myTeam && (
                            <p className="text-xs font-medium mt-1 opacity-80" style={{ color: myTeam.color }}>
                                {myTeam.name}
                            </p>
                        )}
                        {/* Debug info */}
                        <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                            {room?.status || "NO_ROOM"} | Socket: {isConnected ? "✓" : "✗"}
                        </p>
                    </div>
                    {myTeam && (
                        <div className="text-right">
                            <span className="block text-2xl font-mono font-black leading-none">
                                {myTeam.score}
                            </span>
                            <span className="text-[10px] uppercase tracking-widest opacity-60">Punti</span>
                        </div>
                    )}
                </div>

                {/* Horizontal Scoreboard Stripe */}
                <div className="px-2 pb-2">
                    {room && <Scoreboard teams={room.teams} compact highlightTeamId={myTeam?.id} />}
                </div>
            </div>

            {/* 2. Feedback / Question Area */}
            <div className="flex-1 flex items-center justify-center p-6 relative overflow-hidden">
                {/* Ambient Background Light */}
                <div
                    className={`absolute inset-0 transition-opacity duration-500 pointer-events-none opacity-20`}
                    style={{ backgroundColor: canBuzz ? myTeam?.color || '#ffffff' : 'transparent' }}
                />

                <div className="relative z-10 text-center w-full max-w-sm">
                    {isGameEnd ? (
                        <div className="animate-bounce">
                            <p className="text-6xl mb-4">🏆</p>
                            <p className="text-2xl font-bold">Fine Partita!</p>
                        </div>
                    ) : room?.status === "LOBBY" ? (
                        <div className="animate-pulse-slow">
                            <p className="text-5xl mb-6">⏳</p>
                            <p className="text-xl text-muted-foreground">In attesa del Master...</p>
                        </div>
                    ) : (
                        <div className="transition-all duration-300">
                            {/* Status Indicator */}
                            <div className={`
                                inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-6
                                ${canBuzz ? "bg-green-500/20 text-green-400 border border-green-500/50 animate-pulse" :
                                    isTeamLocked ? "bg-red-500/20 text-red-400 border border-red-500/50" :
                                        "bg-white/5 text-muted-foreground border border-white/10"}
                             `}>
                                {canBuzz ? "IL BUZZER È APERTO!" :
                                    isTeamLocked ? "SQUADRA BLOCCATA" :
                                        "ATTENDI DOMANDA"}
                            </div>

                            {currentRound && (
                                <p className="text-xl font-medium leading-relaxed opacity-90">
                                    {currentRound.question}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* 3. Main Action Area (Buzzer) */}
            <div className="flex-none h-[45vh] pb-safe-bottom px-4 pb-4">
                <BuzzButton
                    isActive={canBuzz}
                    isBuzzed={hasBuzzWinner}
                    onBuzz={handleBuzz}
                    winnerName={buzzWinner?.player.name}
                    disabled={isTeamLocked || !currentRound || isGameEnd}
                />
            </div>
        </div>
    );
}
