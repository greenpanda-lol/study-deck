"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import type { Choice, PublicProvider, Role } from "@/lib/providers";
import { DeleteDialog, Modal, send } from "./dialogs";
import { Icon } from "./icons";

const toValue = (c: Choice | null) => (c ? JSON.stringify([c.providerId, c.model]) : "");
export const fromValue = (v: string): Choice | null => {
  if (!v) return null;
  const [providerId, model] = JSON.parse(v);
  return { providerId, model };
};

export function ModelSelect({ label, providers, value, onChange, images }: { label: string; providers: PublicProvider[]; value: Choice | null; onChange: (c: Choice) => void; images?: boolean }) {
  return (
    <label className="field">
      {label}
      <select value={toValue(value)} onChange={(e) => onChange(fromValue(e.target.value)!)}>
        {!value && <option value="" disabled>Válassz modellt</option>}
        {providers.map((p) => (
          <optgroup key={p.id} label={p.name}>
            {p.models.filter((m) => !images || m.vision !== false).map((m) => (
              <option key={m.id} value={toValue({ providerId: p.id, model: m.id })}>{p.name} / {m.id}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function DefaultModels({ providers, reader, generator }: { providers: PublicProvider[]; reader: Choice | null; generator: Choice | null }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [values, setValues] = useState<{ reader: Choice | null; generator: Choice | null }>({ reader, generator });
  const save = async (role: Role, c: Choice) => {
    const before = values;
    setValues({ ...values, [role]: c });
    setError("");
    setSaved("");
    try {
      await send("/api/settings/model", "PUT", { role, ...c });
      setSaved("Elmentve.");
      router.refresh();
    } catch (e) {
      setValues(before);
      setError((e as Error).message);
    }
  };
  return (
    <div className="form">
      <ModelSelect label="Források beolvasása" providers={providers} value={values.reader} onChange={(c) => save("reader", c)} images />
      <p className="muted small">Ez írja ki a szöveget és keresi meg az ábrákat. Olyan modell kell, amely képet is fogad.</p>
      <ModelSelect label="Anyagok készítése" providers={providers} value={values.generator} onChange={(c) => save("generator", c)} />
      <p className="muted small">Ez az alapértelmezett, generáláskor mást is választhatsz.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {saved && <p role="status">{saved}</p>}
    </div>
  );
}

function ProviderForm({ provider, onClose }: { provider?: PublicProvider; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await send(provider ? `/api/providers/${provider.id}` : "/api/providers", provider ? "PUT" : "POST", body);
      onClose();
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title={provider ? "API szerkesztése" : "Új API"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          Név
          <input name="name" defaultValue={provider?.name} required maxLength={80} placeholder="Pl. DeepSeek" autoComplete="off" />
        </label>
        <label className="field">
          API címe
          <input name="baseUrl" type="url" defaultValue={provider?.baseUrl ?? "https://api.deepseek.com"} required autoCapitalize="none" spellCheck={false} />
          <small>Bármelyik OpenAI-kompatibilis szolgáltató címe jó, például https://api.deepseek.com</small>
        </label>
        <label className="field">
          API-kulcs
          <input name="apiKey" type="password" autoComplete="off" placeholder={provider?.hasKey ? "Mentve. Csak akkor írd be, ha cseréled." : ""} />
          <small>A saját szervereden tárolódik, titkosítás nélkül. A böngésző nem kapja vissza.</small>
        </label>
        <label className="field">
          Modellek
          <textarea name="models" rows={3} defaultValue={provider?.models.map((m) => m.id).join("\n")} autoCapitalize="none" spellCheck={false} />
          <small>Hagyd üresen, és lekérem a szolgáltatótól. Kézzel soronként egy modellt írj.</small>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Ellenőrzés…" : "Mentés"}</button>
      </form>
    </Modal>
  );
}

export function ProviderList({ providers }: { providers: PublicProvider[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<PublicProvider | "new" | null>(null);
  const [deleting, setDeleting] = useState<PublicProvider | null>(null);
  return (
    <>
      {providers.length > 0 && (
        <ul className="rows">
          {providers.map((p) => (
            <li key={p.id}>
              <div className="row-text">
                <strong>{p.name}</strong>
                <span>{new URL(p.baseUrl).host}, {p.models.length} modell{p.hasKey ? "" : ", nincs kulcs"}</span>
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
      {editing && <ProviderForm provider={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog
          title="API törlése"
          text={`A(z) „${deleting.name}” és a mentett kulcsa törlődik. A már elkészült anyagaid megmaradnak.`}
          url={`/api/providers/${deleting.id}`}
          onClose={() => setDeleting(null)}
          onDone={() => { setDeleting(null); router.refresh(); }}
        />
      )}
    </>
  );
}

export function CopyBox({ label, text }: { label: string; text: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    // navigator.clipboard needs HTTPS, which a home server usually does not have.
    ref.current!.select();
    setCopied(document.execCommand("copy"));
  };
  return (
    <div className="copybox">
      <div className="copybox-head">
        <span>{label}</span>
        <button type="button" className="btn btn-quiet" onClick={copy}>{copied ? "Másolva" : "Másolás"}</button>
      </div>
      <textarea ref={ref} readOnly aria-label={label} value={text} rows={Math.min(16, text.split("\n").length)} />
    </div>
  );
}
