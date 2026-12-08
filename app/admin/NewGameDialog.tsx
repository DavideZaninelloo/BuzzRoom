interface NewGameDialogProps {
    name: string;
    creating: boolean;
    onChange: (name: string) => void;
    onCreate: () => void;
    onCancel: () => void;
}

export default function NewGameDialog({ name, creating, onChange, onCreate, onCancel }: NewGameDialogProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <form
                role="dialog"
                aria-label="Nuovo quiz"
                className="card animate-fade-in flex w-full max-w-md flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    onCreate();
                }}
            >
                <label className="flex flex-col gap-2 text-xl font-extrabold">
                    Nome del quiz
                    <input className="input font-normal" placeholder="Quiz di Natale" value={name} onChange={(e) => onChange(e.target.value)} autoFocus />
                </label>
                <div className="flex gap-3">
                    <button type="button" onClick={onCancel} className="btn btn-outline flex-1">Annulla</button>
                    <button type="submit" className="btn btn-primary flex-1" disabled={creating || !name.trim()}>
                        {creating ? "Creo…" : "Crea quiz"}
                    </button>
                </div>
            </form>
        </div>
    );
}
