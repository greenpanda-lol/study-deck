"use client";

import { useRouter } from "next/navigation";
import { type DragEvent, useState } from "react";
import type { Source } from "@/lib/db";
import { DeleteDialog, Modal, send } from "./dialogs";
import { Icon } from "./icons";

const TABS = [
  ["sources", "Források"],
  ["create", "Generálás"],
  ["results", "Kész anyagok"],
] as const;

const TYPES = [
  ["prezenter", "Prezenter", "Végigvezet az anyagon, és közben mutatja, miről beszél."],
  ["prezentacio", "Prezentáció", "Diák a források szövegéből és ábráiból."],
  ["idovonal", "Idővonal", "Kattintható események időrendben."],
  ["kviz", "Kvíz", "Kérdések a feltöltött anyagból."],
] as const;

const formatSize = (n: number) =>
  n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))} kB`
    : `${(n / 1024 / 1024).toLocaleString("hu-HU", { maximumFractionDigits: 1 })} MB`;

/** Phones show one panel at a time with tabs; wide screens show all three side by side. */
export function Workspace({ projectId, sources }: { projectId: string; sources: Source[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("sources");
  return (
    <div className="workspace-box">
      <nav className="tabs" aria-label="A témakör részei">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <div className="workspace" data-tab={tab}>
        <Sources projectId={projectId} sources={sources} />
        <section className="panel" data-panel="create">
          <header className="panel-head"><h2>Generálás</h2></header>
          <p className="muted">Ezek még nem használhatók, a következő lépésben készülnek el.</p>
          <ul className="types">
            {TYPES.map(([id, name, text]) => (
              <li key={id}>
                <Icon name={id} />
                <div><strong>{name}</strong><span>{text}</span></div>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel" data-panel="results">
          <header className="panel-head"><h2>Kész anyagok</h2></header>
          <p className="empty">Itt nyithatod majd meg az elkészült anyagokat, közvetlenül az appban.</p>
        </section>
      </div>
    </div>
  );
}

function Sources({ projectId, sources }: { projectId: string; sources: Source[] }) {
  const router = useRouter();
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [viewing, setViewing] = useState<Source | null>(null);
  const [deleting, setDeleting] = useState<Source | null>(null);

  async function upload(files: File[]) {
    if (progress || !files.length) return;
    const failed: string[] = [];
    setErrors([]);
    for (const [i, file] of files.entries()) {
      setProgress(`Feltöltés: ${i + 1} / ${files.length}`);
      const form = new FormData();
      form.set("file", file);
      try {
        await send(`/api/projects/${projectId}/sources`, "POST", form);
      } catch (e) {
        failed.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    setErrors(failed);
    setProgress("");
    router.refresh();
  }

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    upload([...e.dataTransfer.files]);
  };

  return (
    <section
      className="panel"
      data-panel="sources"
      data-dragging={dragging}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
      onDrop={drop}
    >
      <header className="panel-head">
        <h2>Források</h2>
        <label className="btn upload">
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={!!progress}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              upload(files);
            }}
          />
          <Icon name="plus" />
          Feltöltés
        </label>
      </header>
      <p className="muted" role="status">{progress}</p>
      {errors.length > 0 && <div className="error" role="alert">{errors.map((e, i) => <p key={i}>{e}</p>)}</div>}

      {sources.length === 0 && !progress && (
        <p className="empty">Tölts fel képeket vagy PDF-et a tankönyvedből. Gépen ide is húzhatod őket. Fájlonként legfeljebb 50 MB lehet.</p>
      )}
      <ul className="sources">
        {sources.map((s) => {
          const label = (
            <span className="source-text">
              <span className="source-name">{s.name}</span>
              <span className="source-size">{formatSize(s.size)}</span>
            </span>
          );
          return (
            <li key={s.id}>
              {s.mime === "application/pdf" ? (
                <a className="source-open" href={`/api/sources/${s.id}`} target="_blank" rel="noreferrer">
                  <span className="thumb"><Icon name="file" /></span>
                  {label}
                </a>
              ) : (
                <button type="button" className="source-open" onClick={() => setViewing(s)}>
                  <img className="thumb" src={`/api/sources/${s.id}`} alt="" loading="lazy" />
                  {label}
                </button>
              )}
              <button type="button" className="icon-btn" aria-label={`${s.name} törlése`} onClick={() => setDeleting(s)}>
                <Icon name="trash" />
              </button>
            </li>
          );
        })}
      </ul>

      {viewing && (
        <Modal title={viewing.name} onClose={() => setViewing(null)}>
          <img className="viewer" src={`/api/sources/${viewing.id}`} alt={viewing.name} />
        </Modal>
      )}
      {deleting && (
        <DeleteDialog
          title="Forrás törlése"
          text={`A(z) „${deleting.name}” végleg törlődik a szerverről.`}
          url={`/api/sources/${deleting.id}`}
          onClose={() => setDeleting(null)}
          onDone={() => { setDeleting(null); router.refresh(); }}
        />
      )}
    </section>
  );
}
