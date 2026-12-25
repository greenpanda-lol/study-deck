"use client";

import { useRouter } from "next/navigation";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import type { Figure, Page } from "@/lib/db";
import { send } from "./dialogs";
import { Icon } from "./icons";

const CORNERS = ["nw", "ne", "sw", "se"] as const;
const MIN = 0.03;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function moveFrame(f: Figure, grip: string, dx: number, dy: number): Figure {
  if (grip === "move") return { ...f, x: clamp(f.x + dx, 0, 1 - f.w), y: clamp(f.y + dy, 0, 1 - f.h) };
  let [l, t, r, b] = [f.x, f.y, f.x + f.w, f.y + f.h];
  if (grip.includes("w")) l = clamp(l + dx, 0, r - MIN);
  if (grip.includes("e")) r = clamp(r + dx, l + MIN, 1);
  if (grip.includes("n")) t = clamp(t + dy, 0, b - MIN);
  if (grip.includes("s")) b = clamp(b + dy, t + MIN, 1);
  return { ...f, x: l, y: t, w: r - l, h: b - t };
}

/** Refreshes the page while the server is still reading something. */
export function RefreshWhile({ busy }: { busy: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(timer);
  }, [busy, router]);
  return null;
}

export function PageEditor({ page, initial, canRead }: { page: Page; initial: Figure[]; canRead: boolean }) {
  const router = useRouter();
  const [figures, setFigures] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState(page.text);
  const [savedText, setSavedText] = useState(page.text);
  const [error, setError] = useState("");
  const [confirmRead, setConfirmRead] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ grip: string; x: number; y: number; from: Figure } | null>(null);
  const current = figures.find((f) => f.id === selected);

  const run = async (work: () => Promise<unknown>) => {
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const save = (f: Figure) => run(() => send(`/api/figures/${f.id}`, "PATCH", { x: f.x, y: f.y, w: f.w, h: f.h, caption: f.caption }));
  const replace = (f: Figure) => setFigures((all) => all.map((o) => (o.id === f.id ? f : o)));

  // A frame must be selected before it moves, so scrolling over it on a phone changes nothing.
  const start = (e: PointerEvent, f: Figure, grip: string) => {
    e.stopPropagation();
    if (selected !== f.id) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { grip, x: e.clientX, y: e.clientY, from: f };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const r = sheet.current!.getBoundingClientRect();
    replace(moveFrame(d.from, d.grip, (e.clientX - d.x) / r.width, (e.clientY - d.y) / r.height));
  };
  const end = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d && current && (e.clientX !== d.x || e.clientY !== d.y)) save(current);
  };

  const add = () =>
    run(async () => {
      const { id } = await send(`/api/pages/${page.id}/figures`, "POST");
      setFigures([...figures, { id, page_id: page.id, x: 0.25, y: 0.35, w: 0.5, h: 0.3, caption: "", description: "", labels: [] }]);
      setSelected(id);
    });
  const remove = (f: Figure) =>
    run(async () => {
      await send(`/api/figures/${f.id}`, "DELETE");
      setFigures(figures.filter((o) => o.id !== f.id));
      setSelected(null);
    });
  const reread = () => run(async () => { setConfirmRead(false); await send(`/api/pages/${page.id}/read`, "POST"); router.refresh(); });

  const reading = page.status === "reading";
  return (
    <section className="page-editor">
      <div className="page-editor-side">
        <div className="panel-head">
          <h2>{page.number}. oldal</h2>
          <button type="button" className="btn btn-quiet" onClick={add} disabled={reading}><Icon name="plus" />Ábra</button>
        </div>
        <div className="sheet" ref={sheet} onPointerDown={() => setSelected(null)} style={{ aspectRatio: `${page.width} / ${page.height}` }}>
          <img src={`/api/pages/${page.id}/image`} alt={`${page.number}. oldal`} draggable={false} />
          {figures.map((f, i) => (
            <div
              key={f.id}
              className="frame"
              data-selected={f.id === selected}
              style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%` }}
              onPointerDown={(e) => start(e, f, "move")}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            >
              <button type="button" className="frame-tag" aria-label={`${i + 1}. ábra: ${f.caption || "nincs felirat"}`} onClick={() => setSelected(f.id)}>{i + 1}</button>
              {f.id === selected && CORNERS.map((c) => <span key={c} className={`grip grip-${c}`} onPointerDown={(e) => start(e, f, c)} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />)}
            </div>
          ))}
        </div>
        {current ? (
          <div className="figure-form">
            <label className="field">
              Az ábra felirata
              <input value={current.caption} maxLength={300} onChange={(e) => replace({ ...current, caption: e.target.value })} onBlur={() => save(current)} />
            </label>
            <button type="button" className="btn btn-quiet" onClick={() => remove(current)}><Icon name="trash" />Ábra törlése</button>
          </div>
        ) : (
          <p className="muted small">{figures.length ? "Koppints egy ábra keretére, és húzd a helyére vagy a sarkainál méretezd." : "Ezen az oldalon nincs bejelölt ábra."}</p>
        )}
      </div>
      <div className="page-editor-side">
        <div className="panel-head">
          <h2 id={`t-${page.id}`}>Szöveg</h2>
          {canRead && !reading && (
            page.status === "done" && !confirmRead
              ? <button type="button" className="btn btn-quiet" onClick={() => setConfirmRead(true)}>Újraolvasás</button>
              : <button type="button" className="btn" onClick={reread}>{confirmRead ? "Felülírja, mehet" : "Beolvasás"}</button>
          )}
        </div>
        {page.status === "done" && <p className="muted small">{page.model ? `Beolvasta: ${page.model}` : "Kézzel beírt szöveg"}</p>}
        {page.status === "error" && <p className="error" role="alert">{page.error}</p>}
        {reading ? <p className="muted" role="status">Beolvasás folyamatban…</p> : (
          <>
            <textarea className="page-text" aria-labelledby={`t-${page.id}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Még nincs beolvasva. Kézzel is beírhatod a szöveget." />
            {text.includes("[?]") && <p className="muted small">A [?] jelölésű részeket az AI nem tudta biztosan elolvasni.</p>}
            {text !== savedText && (
              <button type="button" className="btn" onClick={() => run(async () => { await send(`/api/pages/${page.id}`, "PATCH", { text }); setSavedText(text); router.refresh(); })}>Szöveg mentése</button>
            )}
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
