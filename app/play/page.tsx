"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function PlayIndex() {
    const router = useRouter();
    const [roomId, setRoomId] = useState("");

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (roomId.trim()) {
            router.push(`/play/${roomId.trim().toUpperCase()}`);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-background to-surface">
            <div className="w-full max-w-md animate-fade-in">
                {/* Header */}
                <div className="text-center mb-10">
                    <div className="text-6xl mb-4 drop-shadow-[0_0_15px_rgba(99,102,241,0.5)]">🎮</div>
                    <h1 className="text-4xl font-black tracking-tight mb-2">Quiz Game</h1>
                    <p className="text-muted-foreground text-lg">Entra in partita</p>
                </div>

                {/* Card */}
                <div className="card glass shadow-2xl overflow-hidden relative">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-accent to-secondary" />

                    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                                Codice Stanza
                            </label>
                            <input
                                type="text"
                                name="roomId"
                                value={roomId}
                                onChange={(e) => setRoomId(e.target.value)}
                                placeholder="ES. ABC123"
                                className="input text-center text-3xl font-mono tracking-[0.2em] h-20 uppercase font-bold bg-black/20 focus:bg-black/40 border-primary/20 focus:border-primary transition-all rounded-xl"
                                maxLength={6}
                                autoFocus
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary h-14 text-lg font-bold shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all active:scale-[0.98]"
                            disabled={!roomId.trim()}
                        >
                            ENTRA
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-white/5 text-center">
                        <p className="text-sm text-muted-foreground">
                            Inquadra il QR code sullo schermo principale<br />
                            per entrare automaticamente
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
