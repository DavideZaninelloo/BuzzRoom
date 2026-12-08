import { Game, Room } from "@/types/game";

interface RoomListProps {
    rooms: Room[];
    games: Game[];
    onDelete: (roomId: string) => void;
}

export default function RoomList({ rooms, games, onDelete }: RoomListProps) {
    if (rooms.length === 0) return null;

    return (
        <section className="mb-10">
            <h2 className="mb-3 text-xl font-extrabold">Stanze aperte</h2>
            <ul className="flex flex-col gap-3">
                {rooms.map((room) => (
                    <li key={room.id} className="card flex items-center gap-4">
                        <div className="min-w-0 flex-1">
                            <h3 className="font-mono text-xl font-bold">{room.id}</h3>
                            <p className="text-sm text-muted">
                                {games.find((g) => g.id === room.gameId)?.name ?? "Quiz non trovato"} · squadre: {(room.teams ?? []).length} · round {room.currentRoundIndex + 1}
                            </p>
                        </div>
                        <button onClick={() => onDelete(room.id)} className="btn btn-outline text-danger">Chiudi</button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
