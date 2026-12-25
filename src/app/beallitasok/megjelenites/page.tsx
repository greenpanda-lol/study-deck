import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ThemePicker } from "@/components/settings";
import { readTheme } from "@/lib/prefs";

export const metadata: Metadata = { title: "Megjelenítés" };

export default async function DisplaySettings() {
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>Megjelenítés</h1></header>
      <section className="card">
        <ThemePicker theme={readTheme((await cookies()).get("theme")?.value)} />
        <p className="muted">Eszközönként külön állítható, így a telefonodon lehet más, mint a gépeden.</p>
      </section>
    </main>
  );
}
