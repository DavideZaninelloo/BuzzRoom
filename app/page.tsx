import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-background to-background">
      {/* Background decoration */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/10 rounded-full blur-[100px]" />
      </div>

      <div className="text-center max-w-3xl w-full animate-fade-in relative z-10">
        <div className="inline-block mb-4 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-muted-foreground tracking-wide uppercase">
          Open Source · MIT
        </div>

        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 leading-tight">
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary via-accent to-secondary">
            Manuel Games
          </span>
          <br />
          <span className="text-foreground">Quiz realtime.</span>
        </h1>

        <p className="text-xl text-muted-foreground mb-12 max-w-2xl mx-auto leading-relaxed">
          La piattaforma definitiva per quiz serali. Collega i telefoni, avvia la partita e sfida i tuoi amici in tempo reale.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
          <Link href="/admin" className="btn btn-primary text-lg px-8 py-4 shadow-lg shadow-primary/20">
            🎯 Gestisci Partite
          </Link>
          <Link href="/play" className="btn btn-outline text-lg px-8 py-4 bg-background/50 backdrop-blur-sm">
            🎮 Entra come Giocatore
          </Link>
          <Link href="/screen" className="btn btn-outline text-lg px-8 py-4 bg-background/50 backdrop-blur-sm">
            📺 Apri Big Screen
          </Link>
        </div>

        <p className="text-center text-sm text-muted-foreground mb-16">
          <a
            href="https://github.com/DavideZaninelloo/Manuel_Games"
            className="underline underline-offset-4 hover:text-foreground transition-colors"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub — clone, gioca, contribuisci
          </a>
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="card glass hover:bg-white/5 transition-colors">
            <div className="text-3xl mb-4 p-3 bg-primary/10 rounded-lg w-fit text-primary">🎛️</div>
            <h3 className="font-bold text-lg mb-2">Master Dashboard</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Crea partite, configura round con domande e media, gestisci il gioco in tempo reale con controllo totale.
            </p>
          </div>
          <div className="card glass hover:bg-white/5 transition-colors">
            <div className="text-3xl mb-4 p-3 bg-accent/10 rounded-lg w-fit text-accent">📱</div>
            <h3 className="font-bold text-lg mb-2">Mobile First</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Buzzer ultra-rapido direttamente sul telefono dei giocatori. Nessuna app da installare, basta un QR code.
            </p>
          </div>
          <div className="card glass hover:bg-white/5 transition-colors">
            <div className="text-3xl mb-4 p-3 bg-secondary/10 rounded-lg w-fit text-secondary">📺</div>
            <h3 className="font-bold text-lg mb-2">Big Screen</h3>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Vista dedicata per TV o proiettore che mostra domande, media e calssifiche spettacolari.
            </p>
          </div>
        </div>

        <div className="mt-16 pt-8 border-t border-white/5 flex justify-center gap-8 text-sm text-muted-foreground">
          <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-green-500"></span> 100% Locale</span>
          <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span> WebSocket Realtime</span>
          <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span> Zero Lag</span>
        </div>
      </div>
    </div>
  );
}
