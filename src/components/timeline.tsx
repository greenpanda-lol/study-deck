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

const MAGNET_RADIUS = 160;
const MAGNET_BOOST = 0.55;

export function Timeline({ title, events, figures, backHref }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const nodes = useRef<(HTMLButtonElement | null)[]>([]);
  const event = open !== null ? events[open] : undefined;
  const figure = event?.figure ? figures[event.figure] : undefined;
  const next = open !== null ? events[open + 1] : undefined;

  const go = useCallback(
    (dir: 1 | -1) => setOpen((i) => (i === null ? 0 : Math.min(events.length - 1, Math.max(0, i + dir)))),
    [events.length],
  );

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
    if (open !== null) nodes.current[open]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [open]);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rail = e.currentTarget;
    const r = rail.getBoundingClientRect();
    rail.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    for (const n of nodes.current) {
      if (!n) continue;
      const nr = n.getBoundingClientRect();
      const dist = Math.abs(e.clientX - (nr.left + nr.width / 2));
      n.style.transform = `scale(${1 + Math.max(0, 1 - dist / MAGNET_RADIUS) * MAGNET_BOOST})`;
    }
  };
  const onLeave = () => {
    for (const n of nodes.current) if (n) n.style.transform = "scale(1)";
  };

  return (
    <div className="timeline">
      <header className="player-bar">
        <Link className="icon-btn" href={backHref} aria-label="Bezárás"><Icon name="close" /></Link>
        <span className="player-title">{title}</span>
        {open !== null && <span className="player-count">{open + 1} / {events.length}</span>}
      </header>

      <div className="timeline-rail" onMouseMove={onMove} onMouseLeave={onLeave}>
        <div className="timeline-spine" aria-hidden="true" />
        <div className="timeline-glow" aria-hidden="true" />
        <div className="timeline-track">
          {events.map((e, i) => (
            <button
              key={i}
              ref={(el) => { nodes.current[i] = el; }}
              type="button"
              className="timeline-node"
              data-open={i === open}
              onClick={() => setOpen((cur) => (cur === i ? null : i))}
            >
              <span className="timeline-node-date">{e.date}</span>
              <i aria-hidden="true" />
              <span className="timeline-node-title">{e.title}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="timeline-detail" data-open={open !== null}>
        <div>
          {event && (
            <div className="timeline-detail-card" key={open}>
              <button type="button" className="icon-btn timeline-nav timeline-nav-prev" onClick={() => go(-1)} disabled={open === 0} aria-label="Előző esemény">
                <Icon name="back" />
              </button>
              <div className="timeline-detail-body">
                <span className="timeline-detail-date">{event.date}</span>
                <h1>{event.title}</h1>
                <p aria-live="polite">{rich(event.text)}</p>
                {figure && (
                  <figure>
                    <img src={figure.src} alt={figure.caption} style={{ "--ratio": figure.ratio } as React.CSSProperties} />
                    {figure.caption && <figcaption>{figure.caption}</figcaption>}
                  </figure>
                )}
                {event.consequence && next && (
                  <p className="timeline-consequence">
                    → ebből következik (<strong>{next.date}</strong>): {rich(event.consequence)}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="icon-btn timeline-nav timeline-nav-next"
                onClick={() => go(1)}
                disabled={open === events.length - 1}
                aria-label="Következő esemény"
              >
                <Icon name="chevron" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
