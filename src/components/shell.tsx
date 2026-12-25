"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import type { Subject } from "@/lib/db";
import { REPO_URL, setCookie } from "@/lib/prefs";
import { Icon, SubjectIcon } from "./icons";
import { cover } from "./notebook";

type Topic = { id: string; subject_id: string; name: string };

const SETTINGS = [
  ["/beallitasok/megjelenites", "Megjelenítés", "display"],
  ["/beallitasok/ai-modell", "AI modell", "model"],
  ["/beallitasok/felolvasas", "Felolvasás", "speaker"],
  ["/beallitasok/instrukciok", "Instrukciók", "pen"],
] as const;

/** The sidebar is a column on wide screens and a drawer on small ones. */
export function Shell({ subjects, topics, initialCollapsed, children }: { subjects: Subject[]; topics: Topic[]; initialCollapsed: boolean; children: ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [drawer]);

  const toggle = () => {
    if (matchMedia("(min-width: 60rem)").matches) {
      setCookie("sidebar", collapsed ? "open" : "closed");
      setCollapsed(!collapsed);
    } else setDrawer(!drawer);
  };

  return (
    <div className="shell" data-collapsed={collapsed} data-drawer={drawer}>
      <header className="navbar">
        <button type="button" className="icon-btn" aria-label="Oldalsáv" aria-controls="sidebar" onClick={toggle}>
          <Icon name="menu" />
        </button>
        <Link className="brand" href="/">
          <img src="/icon-192.png" alt="" width={28} height={28} />
          Study Deck
        </Link>
      </header>
      <div className="scrim" onClick={() => setDrawer(false)} />
      <aside id="sidebar" className="sidebar">
        <Sidebar path={path} subjects={subjects} topics={topics} onNavigate={() => setDrawer(false)} />
      </aside>
      {children}
    </div>
  );
}

function Sidebar({ path, subjects, topics, onNavigate }: { path: string; subjects: Subject[]; topics: Topic[]; onNavigate: () => void }) {
  const [settingsOpen] = useState(path.startsWith("/beallitasok"));
  const topic = topics.find((t) => path === `/temakor/${t.id}`);
  const current = (href: string) => (path === href ? "page" : undefined);
  return (
    <nav aria-label="Fő navigáció" onClick={(e) => (e.target as Element).closest("a") && onNavigate()}>
      <details open>
        <summary>Tantárgyak<Icon name="chevron" /></summary>
        <ul>
          <li><Link href="/" aria-current={current("/")}><Icon name="grid" /><span>Összes tantárgy</span></Link></li>
          {subjects.map((s) => {
            const open = path === `/tantargy/${s.id}` || topic?.subject_id === s.id;
            const own = open ? topics.filter((t) => t.subject_id === s.id) : [];
            return (
              <li key={s.id} style={cover(s.color)}>
                <Link href={`/tantargy/${s.id}`} aria-current={current(`/tantargy/${s.id}`)}>
                  <span className="chip"><SubjectIcon name={s.icon} /></span>
                  <span>{s.name}</span>
                </Link>
                {own.length > 0 && (
                  <ul className="topics">
                    {own.map((t) => (
                      <li key={t.id}><Link href={`/temakor/${t.id}`} aria-current={current(`/temakor/${t.id}`)}><span>{t.name}</span></Link></li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </details>
      <details open={settingsOpen}>
        <summary>Beállítások<Icon name="chevron" /></summary>
        <ul>
          {SETTINGS.map(([href, label, icon]) => (
            <li key={href}><Link href={href} aria-current={current(href)}><Icon name={icon} /><span>{label}</span></Link></li>
          ))}
        </ul>
      </details>
      <a className="support" href={REPO_URL} target="_blank" rel="noreferrer"><Icon name="heart" /><span>Támogatás a GitHubon</span></a>
    </nav>
  );
}
