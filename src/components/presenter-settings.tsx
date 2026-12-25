"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { send } from "./dialogs";
import { Icon } from "./icons";

export type HeadRow = { slug: string; name: string; src: string | null };

export function PresenterSettings({ rows, head }: { rows: HeadRow[]; head: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function run(what: string, job: () => Promise<unknown>) {
    setBusy(what);
    setError("");
    try {
      await job();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy("");
  }

  const choose = (value: string) => run("head", () => send("/api/settings/presenter", "PUT", { head: value }));

  return (
    <div className="form">
      <label className="field">
        Kinek a logója legyen a feje?
        <select value={head} disabled={!!busy} onChange={(e) => choose(e.target.value)}>
          <option value="auto">Azé, aki az anyagot készítette</option>
          {rows.filter((r) => r.src).map((r) => <option key={r.slug} value={r.slug}>Mindig: {r.name}</option>)}
          <option value="none">Ne legyen alak, csak a szövegbuborék</option>
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="heads">
        {rows.map((r) => (
          <li key={r.slug}>
            <span className="head-thumb">{r.src ? <img src={r.src} alt="" /> : <Icon name="model" />}</span>
            <span className="head-name">{r.name}<span className="muted small">{r.src ? "Saját logó" : "Beépített fej"}</span></span>
            <Upload slug={r.slug} busy={!!busy} onPick={(file) => run(r.slug, () => {
              const form = new FormData();
              form.set("slug", r.slug);
              form.set("file", file);
              return send("/api/avatars", "POST", form);
            })} />
            {r.src && (
              <button type="button" className="icon-btn" disabled={!!busy} aria-label={`${r.name} logójának törlése`}
                onClick={() => run(r.slug, () => send(`/api/avatars/${r.slug}`, "DELETE"))}>
                <Icon name="trash" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Upload({ slug, busy, onPick }: { slug: string; busy: boolean; onPick: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn btn-quiet small-btn" disabled={busy} onClick={() => input.current?.click()}>Logó</button>
      <input
        ref={input}
        type="file"
        className="sr-only"
        accept="image/png,image/jpeg,image/webp"
        aria-label={`Logó ${slug} számára`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </>
  );
}
