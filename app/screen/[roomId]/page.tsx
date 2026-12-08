"use client";

import { use } from "react";
import Lobby from "./Lobby";
import RoundView from "./RoundView";
import { ImageSlide, ScreenMessage, Winner } from "./Moments";
import { useScreenRoom } from "./useScreenRoom";

export default function ScreenPage({ params }: { params: Promise<{ roomId: string }> }) {
    const { roomId: rawRoomId } = use(params);
    const roomId = rawRoomId.toUpperCase();
    const screen = useScreenRoom(roomId);
    const { room, currentRound } = screen;

    if (screen.roomError) {
        return <ScreenMessage title="Stanza non trovata" detail={`La stanza ${roomId} non esiste o è scaduta. Creane una nuova dalla regia.`} />;
    }
    if (!room) return <ScreenMessage title="Mi collego…" />;
    if (screen.gameWinner) return <Winner winner={screen.gameWinner} teams={room.teams} />;
    if (room.status === "LOBBY") {
        return <Lobby roomId={roomId} teams={room.teams} qrCodeUrl={screen.qrCodeUrl} joinAddress={screen.joinAddress} />;
    }
    if (currentRound?.type === "IMAGE_SLIDE") return <ImageSlide round={currentRound} room={room} />;

    return <RoundView roomId={roomId} screen={{ ...screen, room }} />;
}
