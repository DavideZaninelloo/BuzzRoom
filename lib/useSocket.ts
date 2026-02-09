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
    const [isConnected, setIsConnected] = useState(false);
    const [usePolling, setUsePolling] = useState(false);
    const pollingRef = useRef<NodeJS.Timeout | null>(null);

    // Polling fallback for Vercel deployment
    const startPolling = useCallback(() => {
        if (!roomId) return;

        const poll = async () => {
            try {
                const res = await fetch(`/api/rooms/${roomId}`);
                if (res.ok) {
                    const room = await res.json();
                    onRoomState?.(room);
                }
            } catch (error) {
                console.error("[Polling] Error:", error);
            }
        };

        // Poll every 1 second
        pollingRef.current = setInterval(poll, 1000);
        poll(); // Initial poll
    }, [roomId, onRoomState]);

    const stopPolling = useCallback(() => {
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
    }, []);

    // Use refs to store callbacks to avoid recreating socket when they change
    const onRoomStateRef = useRef(onRoomState);
    const onEventRef = useRef(onEvent);

    useEffect(() => {
        onRoomStateRef.current = onRoomState;
        onEventRef.current = onEvent;
    }, [onRoomState, onEvent]);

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
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                pollingRef.current = null;
            }
        });

        socket.on("disconnect", () => {
            console.log("[Socket] Disconnected");
            setIsConnected(false);
        });

        socket.on("connect_error", (error) => {
            console.error("[Socket] Connection error:", error.message);
            // If socket fails (e.g., on Vercel), fall back to polling
            if (!usePolling && roomId) {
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
            "PLAYER_JOINED",
            "TEAM_CREATED",
            "ROUND_START",
            "BUZZ_OPEN",
            "BUZZ_WINNER",
            "ANSWER_CORRECT",
            "ANSWER_WRONG",
            "SCORE_UPDATE",
            "ROUND_END",
            "GAME_END",
            "PLAYER_DISCONNECTED",
            "PLAYER_RECONNECTED",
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
    const emit = useCallback((eventName: string, payload: unknown) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit(eventName, payload);
        } else if (usePolling) {
            // For polling mode, use API calls instead
            console.warn("[Socket] Using polling mode, some actions may not work in real-time");
        }
    }, [usePolling]);

    return {
        socket: socketRef.current,
        isConnected,
        usePolling,
        emit,
    };
}
