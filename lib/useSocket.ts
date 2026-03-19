"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { Room } from "@/types/game";

interface UseSocketOptions {
    roomId?: string;
    onRoomState?: (room: Room) => void;
    onEvent?: (eventName: string, data: unknown) => void;
}

export function useSocket(options: UseSocketOptions = {}) {
    const { roomId, onRoomState, onEvent } = options;
    const socketRef = useRef<Socket | null>(null);
    const [socket, setSocket] = useState<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [usePolling, setUsePolling] = useState(false);
    const pollingRef = useRef<NodeJS.Timeout | null>(null);
    const usePollingRef = useRef(usePolling);

    // Use refs to store callbacks to avoid recreating socket when they change
    const onRoomStateRef = useRef(onRoomState);
    const onEventRef = useRef(onEvent);

    useEffect(() => {
        onRoomStateRef.current = onRoomState;
        onEventRef.current = onEvent;
    }, [onRoomState, onEvent]);

    useEffect(() => {
        usePollingRef.current = usePolling;
    }, [usePolling]);

    useEffect(() => {
        // Try to connect to Socket.io
        const socket = io({
            path: "/socket.io",
            transports: ["websocket", "polling"],
            timeout: 5000,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
        });

        socket.on("connect", () => {
            console.log("[Socket] Connected:", socket.id);
            setIsConnected(true);
            setUsePolling(false);
            setSocket(socket);
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                pollingRef.current = null;
            }
        });

        socket.on("disconnect", () => {
            console.log("[Socket] Disconnected");
            setIsConnected(false);
            setSocket(null);
        });

        socket.on("connect_error", (error) => {
            console.error("[Socket] Connection error:", error.message);
            // If socket fails (e.g., on Vercel), fall back to polling
            if (!usePollingRef.current && roomId) {
                console.log("[Socket] Falling back to polling...");
                setUsePolling(true);

                // Start polling inline to avoid dependency issues
                const poll = async () => {
                    try {
                        const res = await fetch(`/api/rooms/${roomId}`);
                        if (res.ok) {
                            const room = await res.json();
                            onRoomStateRef.current?.(room);
                        }
                    } catch (error) {
                        console.error("[Polling] Error:", error);
                    }
                };

                pollingRef.current = setInterval(poll, 1000);
                poll(); // Initial poll
            }
        });

        // Forward all events to the callback
        const eventNames = [
            "ROOM_STATE",
            "TEAM_CREATED",
            "MY_TEAM",
            "ROUND_START",
            "BUZZ_OPEN",
            "BUZZ_CLOSED",
            "BUZZ_WINNER",
            "ANSWER_CORRECT",
            "ANSWER_WRONG",
            "ANSWER_REVEALED",
            "SCORE_UPDATE",
            "SCORE_UPDATED",      // FIX: dedicated score delta event
            "TEAM_LOCKED",        // FIX: immediate team lock notification
            "MEDIA_REVEALED",     // FIX: immediate media reveal notification
            "ROUND_END",
            "GAME_END",
            "TEAM_DISCONNECTED",
            "TEAM_RECONNECTED",
            "TIMER_EXPIRED",
            "RECONNECT_FAILED",   // FIX: was missing from event forwarding list
            "CLUE_REVEALED",      // CLUE_REVEAL: clue revealed by master
            "ERROR",
        ];

        eventNames.forEach((eventName) => {
            socket.on(eventName, (data: unknown) => {
                onEventRef.current?.(eventName, data);
                if (eventName === "ROOM_STATE" && typeof data === "object") {
                    onRoomStateRef.current?.(data as Room);
                }
            });
        });

        socketRef.current = socket;

        return () => {
            socket.disconnect();
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                pollingRef.current = null;
            }
        };
    }, [roomId]);

    // Emit function that works with both socket and polling
    const emit = useCallback(async (eventName: string, payload: unknown) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit(eventName, payload);
            return undefined;
        }

        if (!usePolling || !roomId) {
            console.warn("[Socket] Emit skipped: not connected and polling disabled");
            return undefined;
        }

        let action: string | null = null;
        const body: Record<string, unknown> = {};
        const p = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};

        switch (eventName) {
            case "CREATE_TEAM":
                action = "CREATE_TEAM";
                body.teamName = p.teamName;
                body.color = p.color;
                break;
            case "JOIN_TEAM":
                action = "JOIN_TEAM";
                body.teamId = p.teamId;
                break;
            case "BUZZ":
                action = "BUZZ";
                body.teamId = p.teamId;
                break;
            case "SUBMIT_ANSWER":
                action = "SUBMIT_ANSWER";
                body.teamId = p.teamId;
                body.answer = p.answer;
                break;
            case "UPDATE_SCORE":
                action = "UPDATE_SCORE";
                body.teamId = p.teamId;
                body.points = p.points;
                break;
            default:
                console.warn(`[Socket] Polling mode does not support event: ${eventName}`);
                return undefined;
        }

        body.action = action;

        try {
            const res = await fetch(`/api/rooms/${roomId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            if (!res.ok) return undefined;
            const data = await res.json();
            if (data?.room) {
                onRoomStateRef.current?.(data.room);
            }
            return data;
        } catch (error) {
            console.error("[Polling] Action error:", error);
            return undefined;
        }
    }, [usePolling, roomId]);

    return {
        socket,
        isConnected,
        usePolling,
        emit,
    };
}
