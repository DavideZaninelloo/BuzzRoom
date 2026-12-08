"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSocket } from "@/lib/useSocket";
import { useRoundTimer } from "@/lib/useRoundTimer";
import { Room, Round, Team } from "@/types/game";

export function usePlayerRoom(roomId: string) {

    // State
    const [mounted, setMounted] = useState(false);
    const hasJoinedRoom = useRef(false);
    const [room, setRoom] = useState<Room | null>(null);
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


    // Join flow state (one phone per team)
    const [step, setStep] = useState<"team" | "playing">("team");
    const [error, setError] = useState<string | null>(null);
    const [joinError, setJoinError] = useState<string | null>(null);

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
    const { socket, isConnected, emit } = useSocket({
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
            if (updatedRoom.status === "LOBBY") setCurrentRound(null);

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
                    const { team, token } = data as { team: Team; token: string };
                    setMyTeam(team);
                    setJoinError(null);
                    try {
                        // The token proves this phone owns the team when it reconnects
                        localStorage.setItem(`team_${roomId}`, JSON.stringify({ teamId: team.id, token }));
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
                case "ROUND_UPDATED":
                    setCurrentRound((data as { round: Round }).round);
                    break;
                case "JOIN_REJECTED":
                    setJoinError((data as { message: string }).message);
                    break;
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
                const session = JSON.parse(savedSession) as { teamId: string; token?: string };
                socket.emit("RECONNECT", { roomId, teamId: session.teamId, token: session.token });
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

    const canSend = isConnected;

    // The screen changes only once the server confirms with MY_TEAM
    const createTeam = useCallback((teamName: string, color: string) => {
        if (!teamName.trim() || !canSend) return;
        setJoinError(null);
        emit("CREATE_TEAM", { roomId, teamName: teamName.trim(), color });
    }, [emit, roomId, canSend]);

    const joinTeam = useCallback((teamId: string) => {
        if (!canSend) return;
        setJoinError(null);
        emit("JOIN_TEAM", { roomId, teamId });
    }, [emit, roomId, canSend]);

    const handleBuzz = useCallback(() => {
        if (!myTeam || !canSend) return;
        emit("BUZZ", { roomId });
    }, [emit, myTeam, roomId, canSend]);

    const submitAnswer = (answer: string) => {
        if (!myTeam || hasAnswered || !canSend || !answersReady) return;
        setHasAnswered(true);
        emit("SUBMIT_ANSWER", { roomId, answer });
    };

    const { timeLeft, progress } = useRoundTimer(room?.timer, clockOffsetRef);

    return {
        mounted, step, error, joinError, room, currentRound, myTeam, buzzWinner,
        isTeamLocked, hasAnswered, answersReady, scoreFlash, isConnected,
        timeLeft, progress, createTeam, joinTeam, handleBuzz, submitAnswer,
    };
}
