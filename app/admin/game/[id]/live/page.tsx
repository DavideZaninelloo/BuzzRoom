"use client";

import { useState, useEffect, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSocket } from "@/lib/useSocket";
import { Room, Game, Round, Player, Team } from "@/types/game";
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

    const [game, setGame] = useState<Game | null>(null);
    const [room, setRoom] = useState<Room | null>(null);
    const [qrCode, setQrCode] = useState<string>("");
    const [joinUrl, setJoinUrl] = useState<string>("");
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ player: Player; team: Team } | null>(null);

    useEffect(() => {
        if (!roomId) {
            router.push("/admin");
            return;
        }

        // Fetch game data
        fetch(`/api/games/${gameId}`)
            .then((res) => res.json())
            .then(setGame);

        // Fetch room data with QR
        fetch(`/api/rooms/${roomId}`)
            .then((res) => res.json())
            .then((data) => {
                setRoom(data);
            });

        // Generate QR code
        const serverUrl = `${window.location.protocol}//${window.location.host}`;
        const url = `${serverUrl}/play/${roomId}`;
        setJoinUrl(url);

        // Generate QR (we'll use the one from room creation, but need URL for display)
        import("qrcode").then((QRCode) => {
            QRCode.toDataURL(url, { width: 300, margin: 2 }).then(setQrCode);
        });
    }, [roomId, gameId, router]);

    useEffect(() => {
        if (!socket || !roomId) return;

        // Join as admin observer
        socket.emit("JOIN_AS_OBSERVER", { roomId });

        // Listen for room updates
        socket.on("ROOM_STATE", (updatedRoom: Room) => {
            setRoom(updatedRoom);
        });

        socket.on("ROUND_START", ({ round }: { round: Round }) => {
            setCurrentRound(round);
            setBuzzWinner(null);
        });

        socket.on("BUZZ_WINNER", (data: { player: Player; team: Team }) => {
            setBuzzWinner(data);
        });

        socket.on("ANSWER_CORRECT", () => {
            setBuzzWinner(null);
        });

        socket.on("ANSWER_WRONG", () => {
            // Buzzer might reopen for other teams
        });

        return () => {
            socket.off("ROOM_STATE");
            socket.off("ROUND_START");
            socket.off("BUZZ_WINNER");
            socket.off("ANSWER_CORRECT");
            socket.off("ANSWER_WRONG");
        };
    }, [socket, roomId]);

    const startRound = () => {
        if (socket && roomId) {
            socket.emit("START_ROUND", { roomId });
        }
    };

    const openBuzzer = () => {
        if (socket && roomId) {
            socket.emit("OPEN_BUZZER", { roomId });
        }
    };

    const closeBuzzer = () => {
        if (socket && roomId) {
            socket.emit("CLOSE_BUZZER", { roomId });
        }
    };

    const markCorrect = () => {
        if (socket && roomId) {
            socket.emit("MARK_CORRECT", { roomId });
        }
    };

    const markWrong = () => {
        if (socket && roomId) {
            socket.emit("MARK_WRONG", { roomId });
        }
    };

    const nextRound = () => {
        if (socket && roomId) {
            socket.emit("NEXT_ROUND", { roomId });
        }
    };

    const openScreenView = () => {
        window.open(`/screen/${roomId}`, "_blank");
    };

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
                                {room.players.length} giocatori · {room.teams.length} squadre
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
                                <span className="px-3 py-1 rounded-full bg-primary/20 text-primary">
                                    {room.status}
                                </span>
                            </div>

                            {isLobby ? (
                                <div className="text-center py-8">
                                    <p className="text-muted mb-4">
                                        Invita i giocatori scansionando il QR code
                                    </p>
                                    {qrCode && (
                                        <div className="inline-block bg-white p-4 rounded-lg">
                                            <img src={qrCode} alt="QR Code" className="w-48 h-48" />
                                        </div>
                                    )}
                                    <p className="mt-4 text-sm text-muted break-all">{joinUrl}</p>
                                    <button onClick={startRound} className="btn btn-primary mt-6" disabled={room.teams.length < 1}>
                                        ▶️ Inizia Partita
                                    </button>
                                </div>
                            ) : currentRoundData ? (
                                <div>
                                    <p className="text-lg mb-4">{currentRoundData.question}</p>
                                    {currentRoundData.mediaUrl && (
                                        <div className="mb-4 text-muted">
                                            📎 Media: {currentRoundData.mediaType}
                                        </div>
                                    )}
                                    <div className="flex gap-2 text-sm text-muted">
                                        <span>🎯 {currentRoundData.points} pt</span>
                                        {currentRoundData.penalty > 0 && <span>⚠️ -{currentRoundData.penalty} pt</span>}
                                    </div>
                                </div>
                            ) : null}
                        </div>

                        {/* Buzz Winner Display */}
                        {buzzWinner && (
                            <div className="card bg-gradient-to-r from-secondary to-green-400 text-white">
                                <div className="text-center py-4">
                                    <p className="text-sm uppercase tracking-wide opacity-80">Ha Buzzato!</p>
                                    <p className="text-3xl font-bold">{buzzWinner.player.name}</p>
                                    <p className="text-lg" style={{ color: buzzWinner.team.color }}>
                                        {buzzWinner.team.name}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Control Buttons */}
                        {!isLobby && !isGameEnd && (
                            <div className="card">
                                <h3 className="font-bold mb-4">Controlli</h3>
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

                    {/* Sidebar - Scoreboard & Players */}
                    <div className="flex flex-col gap-4">
                        {/* Scoreboard */}
                        <div className="card">
                            <h3 className="font-bold mb-4">Classifica</h3>
                            {room.teams.length > 0 ? (
                                <Scoreboard teams={room.teams} highlightTeamId={buzzWinner?.team.id} />
                            ) : (
                                <p className="text-muted text-sm">Nessuna squadra</p>
                            )}
                        </div>

                        {/* Players */}
                        <div className="card">
                            <h3 className="font-bold mb-4">
                                Giocatori ({room.players.length})
                            </h3>
                            {room.players.length > 0 ? (
                                <div className="flex flex-col gap-2">
                                    {room.players.map((player) => {
                                        const team = room.teams.find((t) => t.id === player.teamId);
                                        return (
                                            <div
                                                key={player.id}
                                                className="flex items-center gap-2 text-sm"
                                            >
                                                <span
                                                    className={`w-2 h-2 rounded-full ${player.isConnected ? "bg-secondary" : "bg-muted"}`}
                                                />
                                                <span>{player.name}</span>
                                                {team && (
                                                    <span className="text-muted">({team.name})</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-muted text-sm">Nessun giocatore</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
