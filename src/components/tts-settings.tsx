"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import type { PublicTtsProvider, TtsChoice } from "@/lib/tts";
import { DeleteDialog, Modal, send } from "./dialogs";
import { Icon } from "./icons";

/**
 * The model decides which languages can be read aloud; the voice can speak any of them, so the
 * two are chosen one after the other, not paired up. "" for the language lets the model detect it
 * from the text itself.
 */
export function DefaultVoice({ providers, choice }: { providers: PublicTtsProvider[]; choice: TtsChoice | null }) {
  const router = useRouter();
  const [value, setValue] = useState(choice);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const provider = providers.find((p) => p.id === value?.providerId) ?? providers[0];
  const model = provider.models.find((m) => m.id === value?.modelId) ?? provider.models[0];
  const effective: TtsChoice = value ?? { providerId: provider.id, modelId: model.id, voiceId: provider.voices[0].id, languageCode: "" };

  const change = async (next: TtsChoice) => {
    const before = value;
    setValue(next);
    setError("");
    setSaved("");
    try {
      await send("/api/settings/tts", "PUT", next);
      setSaved("Elmentve.");
      router.refresh();
    } catch (e) {
      setValue(before);
      setError((e as Error).message);
    }
  };
  // A stored choice from before models and languages existed here is invalid now; replace it with a real one.
  useEffect(() => {
    if (!value) change(effective);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="form">
      {providers.length > 1 && (
        <label className="field">
          Szolgáltató
          <select
            value={provider.id}
            onChange={(e) => {
              const p = providers.find((x) => x.id === e.target.value)!;
              change({ providerId: p.id, modelId: p.models[0].id, voiceId: p.voices[0].id, languageCode: "" });
            }}
          >
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <label className="field">
        Modell
        <select value={model.id} onChange={(e) => change({ ...effective, providerId: provider.id, modelId: e.target.value, languageCode: "" })}>
          {provider.models.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.languages.length} nyelv)</option>)}
        </select>
      </label>
      <label className="field">
        Nyelv
        <select value={effective.languageCode} onChange={(e) => change({ ...effective, languageCode: e.target.value })}>
          <option value="">Automatikus (a szöveg alapján)</option>
          {model.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
        <small>A kiválasztott modell dönti el, milyen nyelveken tud felolvasni; a hang bármelyiken megszólalhat.</small>
      </label>
      <label className="field">
        Hang
        <select value={effective.voiceId} onChange={(e) => change({ ...effective, voiceId: e.target.value })}>
          {provider.voices.map((v) => (
            <option key={v.id} value={v.id}>{v.name}{v.languages.length ? ` (${v.languages.join(", ")})` : ""}</option>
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
                <span>{new URL(p.baseUrl).host}, {p.voices.length} hang, {p.models.length} modell{p.hasKey ? "" : ", nincs kulcs"}</span>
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
