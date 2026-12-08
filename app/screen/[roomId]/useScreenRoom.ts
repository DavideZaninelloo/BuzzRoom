"use client";

import { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import { useSocket } from "@/lib/useSocket";
import { useRoundTimer } from "@/lib/useRoundTimer";
import { Room, Round, Team } from "@/types/game";

export function useScreenRoom(roomId: string) {
    const { socket, isConnected } = useSocket();
    const hasJoinedRoom = useRef(false);

    const [room, setRoom] = useState<Room | null>(null);
    const [currentRound, setCurrentRound] = useState<Round | null>(null);
    const [buzzWinner, setBuzzWinner] = useState<{ team: Team } | null>(null);
    const [lastAnswer, setLastAnswer] = useState<{
        correct: boolean;
        team: Team;
        points: number;
    } | null>(null);
    const [gameWinner, setGameWinner] = useState<Team | null>(null);
    const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
    const [joinAddress, setJoinAddress] = useState<string>("");
    const [roomError, setRoomError] = useState<string | null>(null);
    const lastRoundIndexRef = useRef<number | null>(null);
    // FIX: Clock offset for timer synchronization (server clock - local clock)
    const clockOffsetRef = useRef(0);
    // FIX: Local mediaRevealed state updated by dedicated MEDIA_REVEALED event
    const [mediaRevealedLocal, setMediaRevealedLocal] = useState(false);
    // CLUE_REVEAL: track which clues have been revealed
    const [revealedClues, setRevealedClues] = useState<number[]>([]);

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
            setJoinAddress(`${ip}${port}/play`);

            QRCode.toDataURL(joinUrl, {
                width: 400,
                margin: 2,
                // Dark modules on white so phone cameras can read the QR
                color: {
                    dark: "#17120f",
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
            if (updatedRoom.status === "LOBBY") setCurrentRound(null);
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

        socket.on("ROUND_UPDATED", ({ round }: { round: Round }) => {
            setCurrentRound(round);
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

        socket.on("GAME_END", (data: { winner?: Team }) => {
            setGameWinner(data.winner ?? null);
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
            socket.off("ROUND_UPDATED");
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

    // Drop the previous result banner when the round changes
    useEffect(() => {
        if (!room || lastRoundIndexRef.current === room.currentRoundIndex) return;
        lastRoundIndexRef.current = room.currentRoundIndex;
        const id = setTimeout(() => {
            setLastAnswer(null);
            setBuzzWinner(null);
        }, 0);
        return () => clearTimeout(id);
    }, [room]);

    const { timeLeft, progress } = useRoundTimer(room?.timer, clockOffsetRef);

    return {
        room, currentRound, buzzWinner, lastAnswer, gameWinner, qrCodeUrl, joinAddress, roomError,
        mediaRevealedLocal, revealedClues, isConnected, timeLeft, progress,
    };
}
