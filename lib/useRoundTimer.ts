"use client";

import { RefObject, useEffect, useState } from "react";
import { Room } from "../types/game";

// Countdown of the running round, corrected by the server/client clock offset
export function useRoundTimer(timer: Room["timer"], clockOffsetRef: RefObject<number>) {
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [progress, setProgress] = useState(100);

    useEffect(() => {
        if (!timer) {
            const id = setTimeout(() => {
                setTimeLeft(null);
                setProgress(100);
            }, 0);
            return () => clearTimeout(id);
        }

        let rafId = 0;
        const update = () => {
            // expiresAt is in server time
            const msLeft = timer.expiresAt - (Date.now() + clockOffsetRef.current);
            const remaining = Math.max(0, Math.ceil(msLeft / 1000));
            setTimeLeft(remaining);
            setProgress(Math.max(0, Math.min(100, (msLeft / (timer.duration * 1000)) * 100)));
            if (remaining > 0) rafId = requestAnimationFrame(update);
        };

        rafId = requestAnimationFrame(update);
        return () => cancelAnimationFrame(rafId);
    }, [timer, clockOffsetRef]);

    return { timeLeft, progress };
}
