"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Reading } from "@/lib/db";
import type { Deck } from "@/lib/materials";
import { send } from "./dialogs";
import { Icon } from "./icons";
import { Presenter, poseFor } from "./presenter";

type Slide = Deck["slides"][number];
type Target = NonNullable<Slide["steps"][number]["target"]>;
/** Labels are fractions of the cropped figure. */
export type PlayerFigure = { src: string; caption: string; ratio: number; labels: { text: string; x: number; y: number }[] };

/** Slides may use **bold** and nothing else. */
export const rich = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));

type PlayerProps = {
  title: string;
  slides: Slide[];
  figures: Record<string, PlayerFigure>;
  backHref: string;
  /** The head of the figure: a logo, or null for the built-in one. */
  head: string | null;
  /** False hides the figure, leaving only the speech bubble. */
  withFigure: boolean;
  materialId: string;
  /** Oldest first; a material may have several, kept side by side. */
  readings: Reading[];
};

export function Player({ title, slides, figures, backHref, head, withFigure, materialId, readings }: PlayerProps) {
  const [at, setAt] = useState({ slide: 0, step: 0 });
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [chosenReading, setChosenReading] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const slide = slides[at.slide];
  const step = slide.steps[at.step];
  const target = step?.target;
  const count = (i: number) => Math.max(1, slides[i].steps.length);
  const first = at.slide === 0 && at.step === 0;
  const last = at.slide === slides.length - 1 && at.step === count(at.slide) - 1;
  const reading =
    (chosenReading && readings.find((r) => r.id === chosenReading)) ||
    readings.findLast((r) => r.status === "done") ||
    readings.at(-1);

  const go = useCallback((dir: 1 | -1) => {
    setAt((p) => {
      const n = (i: number) => Math.max(1, slides[i].steps.length);
      const step = p.step + dir;
      if (step >= 0 && step < n(p.slide)) return { ...p, step };
      const slide = p.slide + dir;
      if (slide < 0 || slide >= slides.length) return p;
      return { slide, step: dir > 0 ? 0 : n(slide) - 1 };
    });
  }, [slides]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Space on a focused button already clicks it.
      if (e.key === " " && (e.target as Element).closest("button, a")) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(1); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(-1); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [go]);

  useLayoutEffect(() => { stage.current!.scrollTop = 0; }, [at.slide]);

  useLayoutEffect(() => {
    const box = content.current!;
    const place = () => setPointer(target ? locate(box, target, slide, figures) : null);
    if (target) find(box, target)?.scrollIntoView({ block: "nearest" });
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [slide, target, figures]);

  const audioUrl = step && reading?.status === "done" ? `/api/materials/${materialId}/speech/${reading.id}/${at.slide}-${at.step}` : null;
  const [playing, progress, toggleAudio] = useSpeech(audioUrl, autoAdvance && !last ? () => {
    setTimeout(() => go(1), 1500);
  } : undefined);

  return (
    <div className="player" data-figure={withFigure}>
      <header className="player-bar">
        <Link className="icon-btn" href={backHref} aria-label="Bezárás"><Icon name="close" /></Link>
        <span className="player-title">{title}</span>
        <span className="player-count">{at.slide + 1} / {slides.length}</span>
      </header>
      <div className="player-progress" aria-hidden="true">
        {slides.map((_, i) => <i key={i} style={{ "--p": i < at.slide ? 1 : i > at.slide ? 0 : (at.step + 1) / count(i) } as React.CSSProperties} />)}
      </div>
      <div className="speech-bar">
        <ReadingMenu
          materialId={materialId}
          readings={readings}
          selected={reading ?? null}
          onSelect={setChosenReading}
          playing={!!audioUrl && playing}
          onPlay={toggleAudio}
        />
      </div>
      <div className="stage" ref={stage} onClick={() => !getSelection()?.toString() && go(1)}>
        <div className="slide" ref={content} key={at.slide} data-split={slide.blocks.length > 1 && slide.blocks.some((b) => b.type === "figure")}>
          <h1>{slide.title}</h1>
          <div className="slide-body">
            {(["text", "figure"] as const).map((side) => (
              <div key={side} className={`slide-${side}`}>
                {groupFacts(slide.blocks.filter((b) => (b.type === "figure") === (side === "figure"))).map((g, i) =>
                  g.length > 1 ? (
                    <div key={i} className="fact-row">{g.map((b, j) => <Block key={j} block={b} active={target} figures={figures} />)}</div>
                  ) : (
                    <Block key={i} block={g[0]} active={target} figures={figures} />
                  ),
                )}
              </div>
            ))}
          </div>
          {pointer && (
            <svg className="pointer" viewBox="0 0 24 24" style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }} aria-hidden="true">
              <path d="M2 2 20.500 9.500 12.800 12.800 9.500 20.500z" />
            </svg>
          )}
        </div>
      </div>
      <div className="presenter">
        {step ? (
          <div className="bubble" data-audio={!!audioUrl} key={`${at.slide}-${at.step}`}>
            <p aria-live="polite">{rich(step.say)}</p>
            {audioUrl && (
              <>
                <button type="button" className="icon-btn bubble-play" onClick={toggleAudio} aria-label={playing ? "Szünet" : "Lejátszás"}>
                  <Icon name={playing ? "pause" : "play"} />
                </button>
                <span className="bubble-progress" aria-hidden="true"><span style={{ "--p": progress } as React.CSSProperties} /></span>
                <button type="button" className="icon-btn bubble-auto" onClick={() => setAutoAdvance(!autoAdvance)} aria-label={autoAdvance ? "Automatikus váltás ki" : "Automatikus váltás be"} data-active={autoAdvance}>
                  <Icon name="autoplay" />
                </button>
              </>
            )}
          </div>
        ) : <span className="bubble-gap" />}
        {withFigure && (
          <div className="presenter-stand">
            <Presenter pose={poseFor(at.slide, at.step, !!target)} head={head} talking={`${at.slide}-${at.step}`} />
          </div>
        )}
      </div>
      <button type="button" className="step-btn nav-back" onClick={() => go(-1)} disabled={first} aria-label="Vissza"><Icon name="back" /></button>
      <button type="button" className="step-btn nav-next" onClick={() => go(1)} disabled={last} aria-label="Tovább"><Icon name="chevron" /></button>
    </div>
  );
}

/** Plays `url` from the start whenever it changes, and reports progress for the bubble's underline. */
function useSpeech(url: string | null, onEnd?: () => void): [boolean, number, () => void] {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setProgress(0);
    audio.current = null;
    if (!url) return;
    const a = new Audio(url);
    audio.current = a;
    const onTime = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("play", () => setPlaying(true));
    a.addEventListener("pause", () => setPlaying(false));
    if (onEnd) a.addEventListener("ended", onEnd);
    a.play().catch(() => {});
    return () => { a.pause(); a.removeEventListener("timeupdate", onTime); if (onEnd) a.removeEventListener("ended", onEnd); };
  }, [url, onEnd]);

  const toggle = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  }, []);

  return [playing, progress, toggle];
}

/**
 * Offers to listen to the material, defaulting to the newest reading; a menu lists every saved
 * reading (none are ever thrown away) and offers to make another one. Polls while one is generating.
 */
function ReadingMenu({
  materialId,
  readings,
  selected,
  onSelect,
  playing,
  onPlay,
}: {
  materialId: string;
  readings: Reading[];
  selected: Reading | null;
  onSelect: (id: string) => void;
  playing: boolean;
  onPlay: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [localError, setLocalError] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!readings.some((r) => r.status === "generating")) return;
    const timer = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(timer);
  }, [readings, router]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("mousedown", onDown);
    return () => removeEventListener("mousedown", onDown);
  }, [open]);

  const create = async () => {
    setBusy(true);
    setLocalError("");
    setOpen(false);
    try {
      await send(`/api/materials/${materialId}/speech`, "POST");
      router.refresh();
    } catch (e) {
      setLocalError((e as Error).message);
    }
    setBusy(false);
  };

  if (!readings.length) {
    return (
      <div className="speech-note">
        <button type="button" className="btn btn-quiet small-btn" disabled={busy} onClick={create}>
          <Icon name="speaker" />Felolvasás készítése
        </button>
        {localError && <span className="error" role="alert">{localError}</span>}
      </div>
    );
  }

  return (
    <div className="speech-note reading-menu" ref={box}>
      {selected?.status === "generating" ? (
        <p className="speech-note" role="status">Felolvasás készül…</p>
      ) : (
        <button type="button" className="btn btn-quiet small-btn" onClick={onPlay} disabled={selected?.status !== "done"}>
          <Icon name={playing ? "pause" : "speaker"} />Felolvasás
        </button>
      )}
      <button type="button" className="icon-btn" aria-label="Felolvasások" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" />
      </button>
      {open && (
        <div className="reading-list" role="menu">
          <button type="button" role="menuitem" disabled={busy} onClick={create}>
            <Icon name="plus" />Új felolvasás készítése
          </button>
          <hr />
          {readings.map((r, i) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              data-active={r.id === selected?.id}
              disabled={r.status !== "done"}
              onClick={() => { onSelect(r.id); setOpen(false); }}
            >
              <Icon name={r.status === "error" ? "close" : r.status === "generating" ? "speaker" : "check"} />
              {i + 1}. felolvasás
              {r.status === "generating" && <span className="muted"> — készül…</span>}
              {r.status === "error" && <span className="muted"> — nem sikerült</span>}
            </button>
          ))}
        </div>
      )}
      {(localError || (selected?.status === "error" && selected.error)) && (
        <span className="error" role="alert">{localError || selected?.error}</span>
      )}
    </div>
  );
}

const find = (root: HTMLElement, t: Target) =>
  [...root.querySelectorAll<HTMLElement>("[data-t]")].find((e) => e.dataset.t === (t.item === undefined ? t.block : `${t.block}:${t.item}`));

function locate(root: HTMLElement, t: Target, slide: Slide, figures: Record<string, PlayerFigure>) {
  const el = find(root, t);
  if (!el) return null;
  const base = root.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const block = slide.blocks.find((b) => b.id === t.block);
  let x = r.right - 6;
  let y = r.top + r.height / 2;
  if (block?.type === "figure") {
    const label = t.label && figures[block.figure]?.labels.find((l) => l.text.trim().toLowerCase() === t.label!.trim().toLowerCase());
    const px = label ? label.x : (t.x ?? 50) / 100;
    const py = label ? label.y : (t.y ?? 50) / 100;
    x = r.left + r.width * px;
    y = r.top + r.height * py;
  } else if (block?.type === "fact" || block?.type === "quote") {
    // These may sit beside another block, so stay inside this one rather than at its right edge.
    x = r.left + r.width / 2;
    y = r.bottom - 6;
  }
  return { x: Math.min(x - base.left, base.width - 30), y: y - base.top };
}

/** Consecutive "fact" blocks are shown together, as a row of cards. */
function groupFacts(blocks: Slide["blocks"]): Slide["blocks"][] {
  const groups: Slide["blocks"][] = [];
  for (const b of blocks) {
    const last = groups[groups.length - 1];
    if (b.type === "fact" && last?.[0].type === "fact") last.push(b);
    else groups.push([b]);
  }
  return groups;
}

function Block({ block: b, active, figures }: { block: Slide["blocks"][number]; active?: Target; figures: Record<string, PlayerFigure> }) {
  const mark = (item?: number) => ({
    "data-t": b.id && (item === undefined ? b.id : `${b.id}:${item}`),
    "data-active": !!b.id && active?.block === b.id && active.item === item,
  });
  switch (b.type) {
    case "paragraph":
      return <p {...mark()}>{rich(b.text)}</p>;
    case "list":
      return <ul className="slide-list" {...mark()}>{b.items.map((t, i) => <li key={i}><span {...mark(i)}>{rich(t)}</span></li>)}</ul>;
    case "fact":
      return <div className="slide-fact" {...mark()}><strong>{b.value}</strong><span>{rich(b.label)}</span></div>;
    case "quote":
      return (
        <blockquote {...mark()}>
          <p>{rich(b.text)}</p>
          {b.source && <cite>{rich(b.source)}</cite>}
        </blockquote>
      );
    case "table":
      return (
        <div className="slide-table">
          <table {...mark()}>
            <thead><tr>{b.head.map((h, i) => <th key={i}>{rich(h)}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i} {...mark(i)}>{r.map((c, j) => <td key={j}>{rich(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case "figure": {
      const f = figures[b.figure];
      if (!f) return <p className="muted">Ez az ábra már nem elérhető.</p>;
      const caption = b.caption ?? f.caption;
      return (
        <figure>
          <img src={f.src} alt={caption} style={{ "--ratio": f.ratio } as React.CSSProperties} {...mark()} />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      );
    }
  }
}
