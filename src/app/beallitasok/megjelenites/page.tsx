import type { Metadata } from "next";
import { cookies } from "next/headers";
import { type HeadRow, PresenterSettings } from "@/components/presenter-settings";
import { ThemePicker } from "@/components/settings";
import { getHead, listAvatars, slugify } from "@/lib/avatars";
import { readTheme } from "@/lib/prefs";
import { listPublicProviders } from "@/lib/providers";

export const metadata: Metadata = { title: "Megjelenítés" };
export const dynamic = "force-dynamic";

/** Everyone who can make a material, plus any logo that was dropped in by hand. */
function headRows(): HeadRow[] {
  const logos = new Map(listAvatars().map((a) => [a.slug, a.src]));
  const rows: HeadRow[] = [];
  const add = (name: string) => {
    const slug = slugify(name);
    if (!slug || rows.some((r) => r.slug === slug)) return;
    rows.push({ slug, name, src: logos.get(slug) ?? null });
  };
  add("Claude (MCP)");
  for (const p of listPublicProviders()) add(p.name);
  for (const [slug, src] of logos) if (!rows.some((r) => r.slug === slug)) rows.push({ slug, name: slug, src });
  return rows;
}

export default async function DisplaySettings() {
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>Megjelenítés</h1></header>
      <section className="card">
        <ThemePicker theme={readTheme((await cookies()).get("theme")?.value)} />
        <p className="muted">Eszközönként külön állítható, így a telefonodon lehet más, mint a gépeden.</p>
      </section>
      <section className="card">
        <h2>Prezenter</h2>
        <p className="muted">
          A prezenterben egy öltönyös alak mondja el az anyagot, és mutat a diára. A feje annak a logója, aki az anyagot
          készítette. Tölts fel hozzá egy-egy képet, vagy másolj PNG-ket a <code>data/avatars</code> mappába.
        </p>
        <PresenterSettings rows={headRows()} head={getHead()} />
      </section>
    </main>
  );
}
