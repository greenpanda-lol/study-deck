"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { setCookie, type Theme, THEMES } from "@/lib/prefs";
import { send } from "./dialogs";

export function ThemePicker({ theme }: { theme: Theme }) {
  const router = useRouter();
  const [value, setValue] = useState(theme);
  return (
    <fieldset>
      <legend>Téma</legend>
      <div className="segments">
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <label key={t}>
            <input type="radio" name="theme" checked={value === t} onChange={() => { setValue(t); setCookie("theme", t); router.refresh(); }} />
            {THEMES[t]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AiForm({ baseUrl, model, hasKey }: { baseUrl: string; model: string; hasKey: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ error?: string; ok?: string }>({});
  const [busy, setBusy] = useState(false);

  async function save(form: HTMLFormElement, removeKey = false) {
    setBusy(true);
    setStatus({});
    const data = Object.fromEntries(new FormData(form));
    try {
      await send("/api/settings/ai", "PUT", removeKey ? { ...data, apiKey: "", removeKey } : data);
      (form.elements.namedItem("apiKey") as HTMLInputElement).value = "";
      setStatus({ ok: removeKey ? "A kulcs törölve." : "Elmentve." });
      router.refresh();
    } catch (e) {
      setStatus({ error: (e as Error).message });
    }
    setBusy(false);
  }

  return (
    <form className="form" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save(e.currentTarget); }}>
      <label className="field">
        API címe
        <input name="baseUrl" type="url" defaultValue={baseUrl} required autoCapitalize="none" spellCheck={false} />
      </label>
      <label className="field">
        Modell
        <input name="model" defaultValue={model} required autoCapitalize="none" autoComplete="off" spellCheck={false} />
      </label>
      <label className="field">
        API-kulcs
        <input name="apiKey" type="password" autoComplete="off" placeholder={hasKey ? "Mentve. Csak akkor írd be, ha cseréled." : "Még nincs megadva"} />
        <small>A kulcs a saját szervereden, az adatbázisban tárolódik, titkosítás nélkül. A böngésző nem kapja vissza.</small>
      </label>
      {status.error && <p className="error" role="alert">{status.error}</p>}
      {status.ok && <p role="status">{status.ok}</p>}
      <div className="actions">
        <button className="btn" disabled={busy}>Mentés</button>
        {hasKey && <button type="button" className="btn btn-quiet" disabled={busy} onClick={(e) => save(e.currentTarget.form!, true)}>Kulcs törlése</button>}
      </div>
    </form>
  );
}
