"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import PlayerGame from "./PlayerGame";
import TeamPicker from "./TeamPicker";
import { usePlayerRoom } from "./usePlayerRoom";

export default function PlayerPage({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId: rawRoomId } = use(params);
    const roomId = rawRoomId.toUpperCase();
    const router = useRouter();
    const player = usePlayerRoom(roomId);

    if (!player.mounted) return <div className="min-h-screen" />;

    if (player.error) {
        return (
            <main className="flex min-h-screen flex-col justify-center gap-4 p-6">
                <h1 className="text-3xl font-extrabold">Non riesco a collegarmi</h1>
                <p className="text-muted">{player.error}</p>
                <button onClick={() => window.location.reload()} className="btn btn-primary">Riprova</button>
                <button onClick={() => router.push("/play")} className="btn btn-outline">Esci</button>
            </main>
        );
    }

    if (player.step === "team") {
        return (
            <TeamPicker
                teams={player.room?.teams ?? []}
                canSend={player.isConnected}
                joinError={player.joinError}
                onCreate={player.createTeam}
                onJoin={player.joinTeam}
            />
        );
    }

    return <PlayerGame player={player} />;
}
