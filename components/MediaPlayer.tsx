"use client";

import { Round } from "@/types/game";
import Image from "next/image";
import { useRef, useEffect } from "react";

interface MediaPlayerProps {
    round: Round;
    autoplay?: boolean;
}

export default function MediaPlayer({ round, autoplay = false }: MediaPlayerProps) {
    const audioRef = useRef<HTMLAudioElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        if (autoplay) {
            if (round.mediaType === "audio" && audioRef.current) {
                audioRef.current.play().catch(() => { });
            }
            if (round.mediaType === "video" && videoRef.current) {
                videoRef.current.play().catch(() => { });
            }
        }
    }, [round, autoplay]);

    if (!round.mediaUrl) {
        return null;
    }

    if (round.mediaType === "audio") {
        return (
            <div className="flex flex-col items-center gap-4">
                <div className="w-32 h-32 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center animate-pulse">
                    <svg className="w-16 h-16 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                    </svg>
                </div>
                <audio
                    ref={audioRef}
                    src={round.mediaUrl}
                    controls
                    className="w-full max-w-md"
                />
            </div>
        );
    }

    if (round.mediaType === "video") {
        return (
            <video
                ref={videoRef}
                src={round.mediaUrl}
                controls
                className="screen-media"
            />
        );
    }

    if (round.mediaType === "image") {
        return (
            <Image
                src={round.mediaUrl}
                alt="Round media"
                width={1280}
                height={720}
                className="screen-media"
            />
        );
    }

    return null;
}
