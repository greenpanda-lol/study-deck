import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { cover } from "@/components/notebook";
import { getProject, getSubject, listPages, listSources } from "@/lib/db";

export const metadata: Metadata = { title: "Teljes szöveg" };

/** Page text is Markdown; headings and bold are enough to make it readable. */
function Text({ text }: { text: string }) {
  const bold = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));
  return (
    <div className="reader-text">
      {text.split("\n").map((line, i) => {
        const heading = /^#{1,6}\s+(.*)/.exec(line);
        return heading ? <h3 key={i}>{bold(heading[1])}</h3> : <span key={i}>{bold(line)}{"\n"}</span>;
      })}
    </div>
  );
}

export default async function FullTextPage({ params }: { params: Promise<{ id: string }> }) {
  const project = getProject((await params).id);
  if (!project) notFound();
  const pages = listSources(project.id).flatMap((source) => listPages(source.id).map((page) => ({ source, page })));
  return (
    <main className="page page-narrow" style={cover(getSubject(project.subject_id)!.color)}>
      <div className="topbar">
        <Link className="back" href={`/temakor/${project.id}`}><Icon name="back" />{project.name}</Link>
      </div>
      <header className="page-head"><h1>Teljes szöveg</h1></header>
      {!pages.length && <p className="empty">Ehhez a témakörhöz még nincs forrás.</p>}
      <div className="reader">
        {pages.map(({ source, page }) => (
          <section key={page.id}>
            <div className="reader-head">
              <h2>{source.name}{source.pages > 1 && `, ${page.number}. oldal`}</h2>
              <Link href={`/forras/${source.id}`}>Ellenőrzés a képpel</Link>
            </div>
            {page.text.trim() ? <Text text={page.text} /> : <p className="muted">{page.status === "done" ? "Ezen az oldalon nincs szöveg." : "Ez az oldal még nincs beolvasva."}</p>}
          </section>
        ))}
      </div>
    </main>
  );
}
