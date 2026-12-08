import Link from "next/link";
import { inkFor, TEAM_PALETTE } from "@/lib/teamColors";

const ENTRIES = [
    { href: "/admin", title: "Faccio il Master", detail: "Prepari il quiz e guidi la serata dal computer.", color: TEAM_PALETTE[0].value },
    { href: "/screen", title: "Sono la TV", detail: "Domande, classifica e QR per entrare.", color: TEAM_PALETTE[1].value },
    { href: "/play", title: "Gioco", detail: "Il telefono diventa il buzzer della tua squadra.", color: TEAM_PALETTE[3].value },
];

export default function Home() {
    return (
        <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-10 p-6">
            <header>
                <h1 className="text-[clamp(3.5rem,13vw,9rem)] font-extrabold leading-none tracking-tighter">BuzzRoom</h1>
                <p className="mt-4 max-w-xl text-2xl text-muted">Il quiz da salotto sulla tua Wi‑Fi. Chi preme per primo si prende lo schermo.</p>
            </header>

            <nav className="grid gap-4 md:grid-cols-3">
                {ENTRIES.map((entry) => (
                    <Link
                        key={entry.href}
                        href={entry.href}
                        style={{ backgroundColor: entry.color, color: inkFor(entry.color) }}
                        className="flex min-h-40 flex-col justify-between gap-4 rounded-3xl p-6 transition-transform hover:-translate-y-1"
                    >
                        <span className="text-3xl font-extrabold leading-tight">{entry.title}</span>
                        <span className="font-medium">{entry.detail}</span>
                    </Link>
                ))}
            </nav>

            <footer className="flex flex-wrap gap-x-6 gap-y-2 text-muted">
                <span>Nessun account, niente cloud.</span>
                <a href="https://github.com/DavideZaninelloo/BuzzRoom" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Codice su GitHub (MIT)</a>
            </footer>
        </main>
    );
}
