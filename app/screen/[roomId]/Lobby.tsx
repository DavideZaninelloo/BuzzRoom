import Image from "next/image";
import { teamStyle } from "@/lib/teamColors";
import { Team } from "@/types/game";

interface LobbyProps {
    roomId: string;
    teams: Team[];
    qrCodeUrl: string;
    joinAddress: string;
}

export default function Lobby({ roomId, teams, qrCodeUrl, joinAddress }: LobbyProps) {
    return (
        <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[auto_1fr]">
            <section className="flex flex-col items-center justify-center gap-6 bg-foreground p-10 text-background">
                <h1 className="text-5xl font-extrabold">Inquadra ed entra</h1>
                {qrCodeUrl ? (
                    <Image src={qrCodeUrl} alt="QR per entrare nella stanza" width={400} height={400} unoptimized className="h-[min(400px,48vh)] w-[min(400px,48vh)] rounded-2xl" />
                ) : (
                    <div className="h-[min(400px,48vh)] w-[min(400px,48vh)] animate-pulse rounded-2xl bg-white" />
                )}
                <div className="text-center">
                    <p className="text-xl font-bold">{joinAddress && `oppure vai su ${joinAddress}`}</p>
                    <p className="mt-1 text-6xl font-extrabold tracking-[0.12em]">{roomId}</p>
                </div>
            </section>

            <section className="flex flex-col gap-6 p-10">
                <h2 className="text-4xl font-extrabold">
                    {teams.length === 0 ? "Chi gioca?" : teams.length === 1 ? "1 squadra dentro" : `${teams.length} squadre dentro`}
                </h2>
                {teams.length === 0 && <p className="text-2xl text-muted">Le squadre compaiono qui appena entrano.</p>}
                <ul className="grid auto-rows-min grid-cols-1 gap-4 xl:grid-cols-2">
                    {teams.map((team) => (
                        <li key={team.id} style={teamStyle(team.color)} className="animate-fade-in truncate rounded-2xl bg-(--team) px-6 py-8 text-4xl font-extrabold text-(--ink)">
                            {team.name}
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
