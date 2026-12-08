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
            reconnectionDelay: 1000,
        });

        socket.on("connect", () => {
            console.log("[Socket] Connected:", socket.id);
            setIsConnected(true);
            setSocket(socket);
        });

        socket.on("disconnect", () => {
            console.log("[Socket] Disconnected");
            setIsConnected(false);
            setSocket(null);
        });

        socket.on("connect_error", (error) => {
            console.error("[Socket] Connection error:", error.message);
        });

        // Forward all events to the callback
        const eventNames = [
            "ROOM_STATE",
            "TEAM_CREATED",
            "MY_TEAM",
            "ROUND_START",
            "ROUND_UPDATED",
            "JOIN_REJECTED",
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
        };
    }, [roomId]);

    const emit = useCallback((eventName: string, payload: unknown) => {
        if (!socketRef.current?.connected) {
            console.warn("[Socket] Emit skipped: not connected");
            return;
        }
        socketRef.current.emit(eventName, payload);
    }, []);

    return {
        socket,
        isConnected,
        emit,
    };
}
