"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type DragEvent, type FormEvent, useEffect, useState } from "react";
import type { Material, MaterialType, SourceSummary } from "@/lib/db";
import type { Choice, PublicProvider } from "@/lib/providers";
import { DeleteDialog, send } from "./dialogs";
import { Icon } from "./icons";
import { ModelSelect } from "./providers";

const TABS = [
  ["sources", "Források"],
  ["create", "Generálás"],
  ["results", "Kész anyagok"],
] as const;
type Tab = (typeof TABS)[number][0];

const TYPES = [
  ["prezenter", "Prezenter", "Végigvezet az anyagon, és közben mutatja, miről beszél."],
  ["prezentacio", "Prezentáció", "Diák a források szövegéből és ábráiból."],
  ["idovonal", "Idővonal", "Kattintható események időrendben."],
  ["kviz", "Kvíz", "Feleletválasztós kérdések a feltöltött anyagból."],
] as const;
const DIFFICULTIES = [
  ["konnyu", "Könnyű"],
  ["kozepes", "Közepes"],
  ["nehez", "Nehéz"],
] as const;

type MaterialRow = Omit<Material, "data"> & { has_reading: 0 | 1 };
type Props = {
  projectId: string;
  sources: SourceSummary[];
  materials: MaterialRow[];
  providers: PublicProvider[];
  generator: Choice | null;
  hasReader: boolean;
  ttsReady: boolean;
};

/** Phones show one panel at a time with tabs; wide screens show all three side by side. */
export function Workspace({ projectId, sources, materials, providers, generator, hasReader, ttsReady }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(materials.length ? "results" : "sources");
  const busy = sources.some((s) => s.reading) || materials.some((m) => m.status === "generating");

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(timer);
  }, [busy, router]);

  return (
    <div className="workspace-box">
      <nav className="tabs" aria-label="A témakör részei">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <div className="workspace" data-tab={tab}>
        <Sources projectId={projectId} sources={sources} hasReader={hasReader} />
        <Create
          projectId={projectId}
          ready={sources.some((s) => s.done)}
          reading={sources.some((s) => s.reading)}
          providers={providers}
          generator={generator}
          ttsReady={ttsReady}
          onStarted={() => setTab("results")}
        />
        <Results materials={materials} />
      </div>
    </div>
  );
}

type Status = { kind: "done" | "reading" | "error" | "new"; text: string; action: string };

function sourceStatus(s: SourceSummary): Status {
  if (s.reading) return { kind: "reading", text: s.pages > 1 ? `Beolvasás… ${s.done} / ${s.pages} oldal` : "Beolvasás…", action: "Megnyitás" };
  if (s.failed) return { kind: "error", text: s.pages > 1 ? `${s.failed} oldal beolvasása nem sikerült` : "A beolvasás nem sikerült", action: "Hiba megnézése" };
  if (s.done < s.pages) return { kind: "new", text: "Nincs beolvasva", action: "Megnyitás" };
  const details = [s.pages > 1 && `${s.pages} oldal`, s.figures > 0 && `${s.figures} ábra`].filter(Boolean);
  return { kind: "done", text: ["Beolvasva", ...details].join(", "), action: "Szöveg megnézése" };
}

/** How much of the whole topic has been read, with a way to all of its text. */
function ReadingSummary({ projectId, sources }: { projectId: string; sources: SourceSummary[] }) {
  const sum = (key: "pages" | "done") => sources.reduce((n, s) => n + s[key], 0);
  const [pages, done] = [sum("pages"), sum("done")];
  const unit = sources.some((s) => s.mime === "application/pdf") ? "oldal" : "kép";
  const reading = sources.some((s) => s.reading);
  return (
    <div className="reading-summary">
      <p role="status">{done} / {pages} {unit} beolvasva{reading && "…"}</p>
      {done < pages && <progress value={done} max={pages} aria-label="Beolvasás" />}
      {done > 0 && <Link className="btn btn-quiet wide" href={`/temakor/${projectId}/szoveg`}>Teljes szöveg</Link>}
    </div>
  );
}

function Sources({ projectId, sources, hasReader }: { projectId: string; sources: SourceSummary[]; hasReader: boolean }) {
  const router = useRouter();
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState<SourceSummary | null>(null);
  const unread = sources.filter((s) => !s.reading && s.done < s.pages);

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
      router.refresh();
    }
    setErrors(failed);
    setProgress("");
  }

  async function read() {
    setErrors([]);
    try {
      for (const s of unread) await send(`/api/sources/${s.id}/read`, "POST");
    } catch (e) {
      setErrors([(e as Error).message]);
    }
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
      {sources.length > 0 && <ReadingSummary projectId={projectId} sources={sources} />}
      <ul className="sources">
        {sources.map((s) => {
          const status = sourceStatus(s);
          return (
          <li key={s.id}>
            <Link className="source-open" href={`/forras/${s.id}`}>
              {s.mime === "application/pdf" ? (
                <span className="thumb"><Icon name="file" /></span>
              ) : (
                <img className="thumb" src={`/api/sources/${s.id}`} alt="" loading="lazy" />
              )}
              <span className="source-text">
                <span className="source-name">{s.name}</span>
                <span className="source-status" data-kind={status.kind}>{status.kind === "done" && <Icon name="check" />}{status.text}</span>
                <span className="source-action">{status.action}</span>
              </span>
            </Link>
            <button type="button" className="icon-btn" aria-label={`${s.name} törlése`} onClick={() => setDeleting(s)}>
              <Icon name="trash" />
            </button>
          </li>
          );
        })}
      </ul>
      {unread.length > 0 && (hasReader ? (
        <button type="button" className="btn btn-quiet wide" onClick={read}>Beolvasás ({unread.length})</button>
      ) : (
        <p className="muted small">A beolvasáshoz <Link href="/beallitasok/ai-modell">adj hozzá egy API-t</Link>, vagy kérd meg a Claude-ot MCP-n keresztül.</p>
      ))}

      {deleting && (
        <DeleteDialog
          title="Forrás törlése"
          text={`A(z) „${deleting.name}” végleg törlődik a szerverről. A belőle vett ábrák a kész anyagokból is eltűnnek.`}
          url={`/api/sources/${deleting.id}`}
          onClose={() => setDeleting(null)}
          onDone={() => { setDeleting(null); router.refresh(); }}
        />
      )}
    </section>
  );
}

function Create({
  projectId,
  ready,
  reading,
  providers,
  generator,
  ttsReady,
  onStarted,
}: {
  projectId: string;
  ready: boolean;
  reading: boolean;
  providers: PublicProvider[];
  generator: Choice | null;
  ttsReady: boolean;
  onStarted: () => void;
}) {
  const router = useRouter();
  const [type, setType] = useState<MaterialType>("prezenter");
  const [choice, setChoice] = useState(generator);
  const [tts, setTts] = useState(false);
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTIES)[number][0]>("kozepes");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await send(`/api/projects/${projectId}/materials`, "POST", {
        type,
        note: new FormData(form).get("note"),
        tts,
        ...(type === "kviz" ? { count, difficulty } : {}),
        ...choice,
      });
      router.refresh();
      onStarted();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <section className="panel" data-panel="create">
      <header className="panel-head"><h2>Generálás</h2></header>
      <form className="form" onSubmit={submit}>
        <fieldset className="types">
          <legend className="sr-only">Mi készüljön?</legend>
          {TYPES.map(([id, name, text]) => (
            <label key={id} className="type">
              <input type="radio" name="type" checked={type === id} onChange={() => setType(id)} />
              <Icon name={id} />
              <span><strong>{name}</strong><span>{text}</span></span>
            </label>
          ))}
        </fieldset>
        {type === "kviz" && (
          <div className="quiz-settings">
            <label className="field">
              Kérdések száma
              <input type="number" min={1} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))} />
            </label>
            <label className="field">
              Nehézség
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}>
                {DIFFICULTIES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </div>
        )}
        <label className="field">
          Mire figyeljen? (nem kötelező)
          <textarea name="note" rows={2} maxLength={2000} placeholder="Pl. az évszámok legyenek hangsúlyosak" />
        </label>
        {providers.length ? (
          <>
            <ModelSelect label="Modell" providers={providers} value={choice} onChange={setChoice} />
            {!ready && <p className="muted small">{reading ? "A források beolvasása után indítható." : "Előbb tölts fel és olvass be legalább egy forrást."}</p>}
            {ttsReady && type !== "idovonal" && type !== "kviz" && (
              <label className="check">
                <input type="checkbox" checked={tts} onChange={(e) => setTts(e.target.checked)} />
                Felolvasás (text-to-speech) készítése is
              </label>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn" disabled={busy || !ready || reading || !choice}>Elkészítés</button>
          </>
        ) : (
          <p className="muted">Ehhez <Link href="/beallitasok/ai-modell">adj hozzá egy API-t, vagy kapcsold össze a Claude-dal</Link>.</p>
        )}
      </form>
    </section>
  );
}

function Results({ materials }: { materials: MaterialRow[] }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<MaterialRow | null>(null);
  return (
    <section className="panel" data-panel="results">
      <header className="panel-head"><h2>Kész anyagok</h2></header>
      {materials.length === 0 && <p className="empty">Itt jelennek meg az elkészült anyagok, és itt is nyithatod meg őket.</p>}
      <ul className="sources">
        {materials.map((m) => {
          const body = (
            <>
              <span className="material-icon"><Icon name={m.type} /></span>
              <span className="source-text">
                <span className="material-name">{m.title}{!!m.has_reading && <Icon name="speaker" />}</span>
                <span className="source-size" data-bad={m.status === "error"}>
                  {m.status === "generating" ? `Készül… (${m.origin})` : m.status === "error" ? m.error : m.origin}
                </span>
              </span>
            </>
          );
          return (
            <li key={m.id} aria-busy={m.status === "generating"}>
              {m.status === "done" ? <Link className="source-open" href={`/anyag/${m.id}`}>{body}</Link> : <div className="source-open">{body}</div>}
              <button type="button" className="icon-btn" aria-label={`${m.title} törlése`} onClick={() => setDeleting(m)}><Icon name="trash" /></button>
            </li>
          );
        })}
      </ul>
      {deleting && (
        <DeleteDialog
          title="Anyag törlése"
          text={`A(z) „${deleting.title}” végleg törlődik.`}
          url={`/api/materials/${deleting.id}`}
          onClose={() => setDeleting(null)}
          onDone={() => { setDeleting(null); router.refresh(); }}
        />
      )}
    </section>
  );
}
