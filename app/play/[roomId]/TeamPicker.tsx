"use client";

import { useState } from "react";
import { inkFor, TEAM_PALETTE, teamStyle } from "@/lib/teamColors";
import { Team } from "@/types/game";

interface TeamPickerProps {
    teams: Team[];
    canSend: boolean;
    joinError: string | null;
    onCreate: (name: string, color: string) => void;
    onJoin: (teamId: string) => void;
}

export default function TeamPicker({ teams, canSend, joinError, onCreate, onJoin }: TeamPickerProps) {
    const [name, setName] = useState("");
    const [picked, setPicked] = useState<string | null>(null);
    // Until the player chooses, offer a colour no other team is using
    const free = TEAM_PALETTE.find((c) => !teams.some((t) => t.color === c.value));
    const color = picked ?? (free ?? TEAM_PALETTE[0]).value;

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 p-6">
            <h1 className="text-4xl font-extrabold">La tua squadra</h1>

            {joinError && <p role="alert" className="rounded-xl bg-danger p-3 font-bold text-[#230804]">{joinError}</p>}

            <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    onCreate(name, color);
                }}
            >
                <label className="flex flex-col gap-2 font-bold">
                    Nome
                    <input className="input text-xl" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} placeholder="I Fulmini" />
                </label>

                <fieldset>
                    <legend className="mb-2 font-bold">Colore</legend>
                    <div className="grid grid-cols-4 gap-3">
                        {TEAM_PALETTE.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                aria-label={option.name}
                                aria-pressed={color === option.value}
                                onClick={() => setPicked(option.value)}
                                className="aspect-square rounded-2xl text-3xl font-extrabold"
                                style={{ backgroundColor: option.value, color: inkFor(option.value) }}
                            >
                                {color === option.value ? "✓" : ""}
                            </button>
                        ))}
                    </div>
                </fieldset>

                <button type="submit" style={teamStyle(color)} disabled={!name.trim() || !canSend} className="btn h-16 bg-(--team) text-xl text-(--ink)">
                    Entra in gioco
                </button>
            </form>

            {teams.length > 0 && (
                <section>
                    <h2 className="mb-3 font-bold text-muted">Oppure riprendi una squadra</h2>
                    <ul className="flex flex-col gap-2">
                        {teams.map((team) => (
                            <li key={team.id}>
                                <button
                                    onClick={() => onJoin(team.id)}
                                    disabled={!canSend || team.isConnected}
                                    style={teamStyle(team.color)}
                                    className="btn w-full justify-between bg-(--team) py-4 text-(--ink)"
                                >
                                    <span className="truncate text-lg">{team.name}</span>
                                    <span className="text-sm">{team.isConnected ? "Già collegata" : "Riprendi"}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </main>
    );
}
