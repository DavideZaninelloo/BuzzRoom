"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface RoomCodeFormProps {
    basePath: "/play" | "/screen";
    title: string;
    hint: string;
    action: string;
}

export default function RoomCodeForm({ basePath, title, hint, action }: RoomCodeFormProps) {
    const router = useRouter();
    const [roomId, setRoomId] = useState("");

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
            <h1 className="text-5xl font-extrabold">{title}</h1>
            <p className="text-lg text-muted">{hint}</p>
            <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    const code = roomId.trim().toUpperCase();
                    if (code) router.push(`${basePath}/${code}`);
                }}
            >
                <label className="flex flex-col gap-2 font-bold">
                    Codice stanza
                    <input
                        type="text"
                        name="roomId"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        placeholder="ABC123"
                        maxLength={6}
                        autoFocus
                        autoComplete="off"
                        className="input h-20 text-center font-mono text-4xl uppercase tracking-[0.2em]"
                    />
                </label>
                <button type="submit" disabled={!roomId.trim()} className="btn btn-primary h-14 text-lg">{action}</button>
            </form>
        </main>
    );
}
