"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import type { InstructionKind } from "@/lib/instructions";
import { send } from "./dialogs";

export function InstructionsForm({ kind, value, fallback, placeholder }: { kind: InstructionKind; value: string; fallback: string; placeholder: string }) {
  const router = useRouter();
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(value);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ error?: string; ok?: string }>({});

  async function store(next: string) {
    setBusy(true);
    setStatus({});
    try {
      await send("/api/settings/instructions", "PUT", { kind, text: next });
      setSaved(next);
      setStatus({ ok: "Elmentve. A következő beolvasástól és generálástól érvényes." });
      router.refresh();
    } catch (e) {
      setStatus({ error: (e as Error).message });
    }
    setBusy(false);
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    store(text);
  };

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span className="sr-only">Instrukciók</span>
        <textarea className="instructions" value={text} onChange={(e) => setText(e.target.value)} rows={10} maxLength={10_000} placeholder={placeholder} />
      </label>
      {status.error && <p className="error" role="alert">{status.error}</p>}
      {status.ok && <p role="status">{status.ok}</p>}
      <div className="actions">
        <button className="btn" disabled={busy || text === saved}>Mentés</button>
        {text.trim() !== fallback.trim() && (
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => { setText(fallback); store(fallback); }}>
            Alapértelmezett visszaállítása
          </button>
        )}
      </div>
    </form>
  );
}
