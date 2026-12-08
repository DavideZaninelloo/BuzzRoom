"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const res = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password }),
            });

            if (res.ok) {
                router.push("/admin");
                router.refresh();
            } else {
                setError("Password errata");
            }
        } catch {
            setError("Errore di connessione");
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
            <h1 className="text-5xl font-extrabold">Regia</h1>
            <p className="text-muted">La password è scritta nel terminale dove hai avviato BuzzRoom.</p>
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <label className="flex flex-col gap-2 font-bold">
                    Password
                    <input type="password" className="input text-lg" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
                </label>
                {error && <p role="alert" className="font-bold text-danger">{error}</p>}
                <button type="submit" disabled={loading || !password} className="btn btn-primary h-14">
                    {loading ? "Verifico…" : "Entra"}
                </button>
            </form>
        </main>
    );
}
