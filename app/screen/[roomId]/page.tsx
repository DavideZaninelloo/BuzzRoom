"use client";

import { useState, useEffect, use } from "react";
import { useSocket } from "@/lib/useSocket";
import { Room, Round, Player, Team, Game } from "@/types/game";
import Scoreboard from "@/components/Scoreboard";
import MediaPlayer from "@/components/MediaPlayer";

export default function ScreenView({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId: rawRoomId } = use(params);
    const roomId = rawRoomId.toUpperCase(); // Normalize to uppercase
    const { socket, isConnected } = useSocket();

    const [room, setRoom] = useState<Room | null>(null);
    const [game, setGame] = useState<Game | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ player: Player; team: Team } | null>(null);
    const [lastAnswer, setLastAnswer] = useState<{
        correct: boolean;
        team: Team;
        points: number;
    } | null>(null);
    const [gameWinner, setGameWinner] = useState<Team | null>(null);

    useEffect(() => {
        if (!socket || !roomId) return;

        // Join as observer
        socket.emit("JOIN_AS_OBSERVER", { roomId });

        socket.on("ROOM_STATE", (updatedRoom: Room) => {
            setRoom(updatedRoom);
            // Fetch game data if we don't have it
            if (!game && updatedRoom.gameId) {
                fetch(`/api/games/${updatedRoom.gameId}`)
                    .then((res) => res.json())
                    .then((gameData) => {
                        setGame(gameData);
                        if (gameData.rounds[updatedRoom.currentRoundIndex]) {
                            setCurrentRound(gameData.rounds[updatedRoom.currentRoundIndex]);
                        }
                    });
            } else if (game) {
                setCurrentRound(game.rounds[updatedRoom.currentRoundIndex] || null);
            }
        });

        socket.on("ROUND_START", ({ round }: { round: Round }) => {
            setCurrentRound(round);
            setBuzzWinner(null);
            setLastAnswer(null);
        });

        socket.on("BUZZ_OPEN", () => {
            setBuzzWinner(null);
        });

        socket.on("BUZZ_WINNER", (data: { player: Player; team: Team }) => {
            setBuzzWinner(data);
            // Play sound effect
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

        socket.on("GAME_END", (data: { winner: Team }) => {
            setGameWinner(data.winner);
            playSound("gameEnd");
        });

        return () => {
            socket.off("ROOM_STATE");
            socket.off("ROUND_START");
            socket.off("BUZZ_OPEN");
            socket.off("BUZZ_WINNER");
            socket.off("ANSWER_CORRECT");
            socket.off("ANSWER_WRONG");
            socket.off("GAME_END");
        };
    }, [socket, roomId, game]);

    const playSound = (type: string) => {
        // Sound effects can be added to /public/sounds
        // For now, just log
        console.log(`[Sound] ${type}`);
    };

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
            <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[var(--background)] to-[var(--surface)] p-8">
                <div className="text-center">
                    <h1 className="text-6xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-4">
                        🎮 Quiz Game
                    </h1>
                    <p className="text-2xl text-muted mb-8">In attesa dei giocatori...</p>

                    <div className="flex flex-col gap-4 mb-12">
                        <p className="text-xl">Room: <span className="font-bold text-primary">{roomId}</span></p>
                        <p className="text-muted">
                            {room.players.length} giocatori · {room.teams.length} squadre
                        </p>
                    </div>

                    {room.teams.length > 0 && (
                        <div className="max-w-md mx-auto">
                            <h3 className="text-xl font-bold mb-4">Squadre</h3>
                            <div className="flex flex-wrap gap-4 justify-center">
                                {room.teams.map((team) => (
                                    <div
                                        key={team.id}
                                        className="card flex items-center gap-3 px-6 py-3"
                                        style={{ borderLeft: `4px solid ${team.color}` }}
                                    >
                                        <span className="font-bold">{team.name}</span>
                                        <span className="text-muted">
                                            ({room.players.filter((p) => p.teamId === team.id).length})
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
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
                <div className="mb-8">
                    <p className="text-muted text-lg">
                        Round {room.currentRoundIndex + 1} {game ? `/ ${game.rounds.length}` : ""}
                    </p>
                </div>

                {/* Question */}
                <div className="flex-1 flex flex-col items-center justify-center text-center">
                    {buzzWinner ? (
                        // Buzz Winner Display
                        <div className="animate-fade-in">
                            <p className="text-2xl text-muted mb-4">HA BUZZATO!</p>
                            <p
                                className="text-6xl font-bold mb-4"
                                style={{ color: buzzWinner.team.color }}
                            >
                                {buzzWinner.player.name}
                            </p>
                            <p className="text-3xl" style={{ color: buzzWinner.team.color }}>
                                {buzzWinner.team.name}
                            </p>
                        </div>
                    ) : lastAnswer ? (
                        // Answer Result Display
                        <div className="animate-fade-in">
                            <p
                                className="text-8xl mb-4"
                                style={{ color: lastAnswer.correct ? "var(--secondary)" : "var(--danger)" }}
                            >
                                {lastAnswer.correct ? "✓" : "✗"}
                            </p>
                            <p className="text-4xl font-bold" style={{ color: lastAnswer.team.color }}>
                                {lastAnswer.team.name}
                            </p>
                            <p className="text-2xl mt-4">
                                {lastAnswer.correct
                                    ? `+${lastAnswer.points} punti`
                                    : lastAnswer.points > 0
                                        ? `-${lastAnswer.points} punti`
                                        : "Sbagliato!"}
                            </p>
                        </div>
                    ) : currentRound ? (
                        // Question Display
                        <div className="animate-fade-in w-full max-w-4xl">
                            {currentRound.mediaUrl && (
                                <div className="mb-8">
                                    <MediaPlayer round={currentRound} autoplay />
                                </div>
                            )}
                            <p className="screen-question">{currentRound.question}</p>

                            {/* Buzzer Status */}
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
