import type { Metadata } from "next";
import { InstructionsForm } from "@/components/instructions";
import { DEFAULT_INSTRUCTIONS, getInstructions } from "@/lib/instructions";

export const metadata: Metadata = { title: "Instrukciók" };
export const dynamic = "force-dynamic";

export default function InstructionsPage() {
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>Instrukciók</h1></header>
      <section className="card">
        <h2>Képbeolvasási instrukciók</h2>
        <p className="muted">
          Ez szabja meg, mi kerüljön az oldalak szövegébe. Az ábrák felismerését nem befolyásolja, azokat az app továbbra is bejelöli és kivágja.
          A Claude is ezt követi, ha MCP-n keresztül olvas be egy oldalt.
        </p>
        <InstructionsForm
          kind="reading"
          value={getInstructions("reading")}
          fallback={DEFAULT_INSTRUCTIONS.reading}
          placeholder="Pl. a feladatokat és a táblázatokat hagyd ki."
        />
      </section>
      <section className="card">
        <h2>Anyagkészítési instrukciók</h2>
        <p className="muted">
          Ez minden anyagtípusra (prezenter, prezentáció, idővonal) érvényes. Egy-egy anyaghoz a generálásnál külön megjegyzést is írhatsz.
        </p>
        <InstructionsForm
          kind="generating"
          value={getInstructions("generating")}
          fallback={DEFAULT_INSTRUCTIONS.generating}
          placeholder="Pl. minden diára kerüljön évszám, és a végén legyen összefoglaló."
        />
      </section>
    </main>
  );
}
