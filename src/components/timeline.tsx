"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Timeline as TimelineData } from "@/lib/materials";
import { Icon } from "./icons";
import type { PlayerFigure } from "./player";
import { rich } from "./player";

type Event = TimelineData["events"][number];

type Props = {
  title: string;
  events: Event[];
  figures: Record<string, PlayerFigure>;
  backHref: string;
};

export function Timeline({ title, events, figures, backHref }: Props) {
  const [at, setAt] = useState(0);
  const dots = useRef<(HTMLButtonElement | null)[]>([]);
  const event = events[at];
  const figure = event.figure ? figures[event.figure] : undefined;

  const go = useCallback((dir: 1 | -1) => setAt((i) => Math.min(events.length - 1, Math.max(0, i + dir))), [events.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && (e.target as Element).closest("button, a")) return;
      if (["ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); go(1); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(-1); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [go]);

  useEffect(() => {
    dots.current[at]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [at]);

  return (
    <div className="timeline">
      <header className="player-bar">
        <Link className="icon-btn" href={backHref} aria-label="Bezárás"><Icon name="close" /></Link>
        <span className="player-title">{title}</span>
        <span className="player-count">{at + 1} / {events.length}</span>
      </header>
      <div className="timeline-rail">
        <div className="timeline-track">
          {events.map((e, i) => (
            <button
              key={i}
              ref={(el) => { dots.current[i] = el; }}
              type="button"
              className="timeline-dot"
              data-active={i === at}
              data-done={i < at}
              onClick={() => setAt(i)}
            >
              <span className="timeline-date">{e.date}</span>
              <i aria-hidden="true" />
              <span className="timeline-dot-title">{e.title}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="timeline-detail">
        <button type="button" className="icon-btn timeline-nav" onClick={() => go(-1)} disabled={at === 0} aria-label="Előző esemény"><Icon name="back" /></button>
        <div className="timeline-card" key={at}>
          <span className="timeline-card-date">{event.date}</span>
          <h1>{event.title}</h1>
          <p aria-live="polite">{rich(event.text)}</p>
          {figure && (
            <figure>
              <img src={figure.src} alt={figure.caption} style={{ "--ratio": figure.ratio } as React.CSSProperties} />
              {figure.caption && <figcaption>{figure.caption}</figcaption>}
            </figure>
          )}
        </div>
        <button type="button" className="icon-btn timeline-nav" onClick={() => go(1)} disabled={at === events.length - 1} aria-label="Következő esemény"><Icon name="chevron" /></button>
      </div>
    </div>
  );
}
