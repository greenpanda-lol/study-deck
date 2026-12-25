"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import type { PublicTtsProvider, TtsChoice } from "@/lib/tts";
import { DeleteDialog, Modal, send } from "./dialogs";
import { Icon } from "./icons";

const toValue = (c: TtsChoice | null) => (c ? JSON.stringify([c.providerId, c.voiceId]) : "");
const fromValue = (v: string): TtsChoice | null => {
  if (!v) return null;
  const [providerId, voiceId] = JSON.parse(v);
  return { providerId, voiceId };
};

export function DefaultVoice({ providers, choice }: { providers: PublicTtsProvider[]; choice: TtsChoice | null }) {
  const router = useRouter();
  const [value, setValue] = useState(choice);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const change = async (c: TtsChoice) => {
    const before = value;
    setValue(c);
    setError("");
    setSaved("");
    try {
      await send("/api/settings/tts", "PUT", c);
      setSaved("Elmentve.");
      router.refresh();
    } catch (e) {
      setValue(before);
      setError((e as Error).message);
    }
  };
  return (
    <div className="form">
      <label className="field">
        Felolvasó hang
        <select value={toValue(value)} onChange={(e) => change(fromValue(e.target.value)!)}>
          {!value && <option value="" disabled>Válassz hangot</option>}
          {providers.map((p) => (
            <optgroup key={p.id} label={p.name}>
              {p.voices.map((v) => (
                <option key={v.id} value={toValue({ providerId: p.id, voiceId: v.id })}>{p.name} / {v.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {saved && <p role="status">{saved}</p>}
    </div>
  );
}

function TtsProviderForm({ provider, onClose }: { provider?: PublicTtsProvider; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await send(provider ? `/api/tts-providers/${provider.id}` : "/api/tts-providers", provider ? "PUT" : "POST", body);
      onClose();
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title={provider ? "API szerkesztése" : "Új felolvasó API"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          Név
          <input name="name" defaultValue={provider?.name} required maxLength={80} placeholder="Pl. ElevenLabs" autoComplete="off" />
        </label>
        <label className="field">
          API címe
          <input name="baseUrl" type="url" defaultValue={provider?.baseUrl ?? "https://api.elevenlabs.io"} required autoCapitalize="none" spellCheck={false} />
          <small>Az ElevenLabs REST API címe, vagy egy ezt utánzó szolgáltatóé.</small>
        </label>
        <label className="field">
          API-kulcs
          <input name="apiKey" type="password" autoComplete="off" placeholder={provider?.hasKey ? "Mentve. Csak akkor írd be, ha cseréled." : ""} />
          <small>A saját szervereden tárolódik, titkosítás nélkül. A böngésző nem kapja vissza.</small>
        </label>
        <label className="field">
          Hangok
          <textarea name="voices" rows={3} defaultValue={provider?.voices.map((v) => `${v.id} ${v.name}`).join("\n")} autoCapitalize="none" spellCheck={false} />
          <small>Hagyd üresen, és lekérem a szolgáltatótól. Kézzel soronként egy hangazonosítót írj, utána szóközzel a nevét.</small>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Ellenőrzés…" : "Mentés"}</button>
      </form>
    </Modal>
  );
}

export function TtsProviderList({ providers }: { providers: PublicTtsProvider[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<PublicTtsProvider | "new" | null>(null);
  const [deleting, setDeleting] = useState<PublicTtsProvider | null>(null);
  return (
    <>
      {providers.length > 0 && (
        <ul className="rows">
          {providers.map((p) => (
            <li key={p.id}>
              <div className="row-text">
                <strong>{p.name}</strong>
                <span>{new URL(p.baseUrl).host}, {p.voices.length} hang{p.hasKey ? "" : ", nincs kulcs"}</span>
              </div>
              <button type="button" className="icon-btn" aria-label={`${p.name} szerkesztése`} onClick={() => setEditing(p)}><Icon name="edit" /></button>
              <button type="button" className="icon-btn" aria-label={`${p.name} törlése`} onClick={() => setDeleting(p)}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button type="button" className={providers.length ? "btn btn-quiet" : "btn"} onClick={() => setEditing("new")}><Icon name="plus" />API hozzáadása</button>
      </div>
      {editing && <TtsProviderForm provider={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog
          title="API törlése"
          text={`A(z) „${deleting.name}” és a mentett kulcsa törlődik. A már elkészült felolvasások megmaradnak.`}
          url={`/api/tts-providers/${deleting.id}`}
          onClose={() => setDeleting(null)}
          onDone={() => { setDeleting(null); router.refresh(); }}
        />
      )}
    </>
  );
}
