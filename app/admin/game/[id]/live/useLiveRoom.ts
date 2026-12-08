"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "@/lib/useSocket";
import { Room, Game, Team } from "@/types/game";

export function useLiveRoom(gameId: string, roomId: string | null) {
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

    return {
        roomId, isConnected, game, room, qrCode, joinUrl, buzzWinner, revealedClues, loadError,
        startRound, openBuzzer, closeBuzzer, markCorrect, markWrong, nextRound, revealMedia, revealAnswer, revealClue,
    };
}

export type LiveState = ReturnType<typeof useLiveRoom>;
