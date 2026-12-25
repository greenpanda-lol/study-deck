import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NewProject, SubjectActions } from "@/components/dialogs";
import { Icon, SubjectIcon } from "@/components/icons";
import { cover } from "@/components/notebook";
import { getSubject, listProjects } from "@/lib/db";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getSubject((await params).id)?.name };
}

const date = new Intl.DateTimeFormat("hu-HU", { dateStyle: "medium" });

export default async function SubjectPage({ params }: Props) {
  const subject = getSubject((await params).id);
  if (!subject) notFound();
  const projects = listProjects(subject.id);
  return (
    <main className="page" style={cover(subject.color)}>
      <div className="topbar">
        <Link className="back" href="/"><Icon name="back" />Tantárgyak</Link>
        <SubjectActions subject={subject} />
      </div>
      <header className="page-head">
        <span className="badge"><SubjectIcon name={subject.icon} /></span>
        <h1>{subject.name}</h1>
        <NewProject subjectId={subject.id} />
      </header>
      {projects.length ? (
        <ul className="projects">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/temakor/${p.id}`}>
                <strong>{p.name}</strong>
                <span>{p.source_count ? `${p.source_count} forrás` : "Nincs forrás"}, {date.format(p.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Még nincs témakör. Hozz létre egyet egy fejezethez vagy dolgozathoz, és töltsd fel hozzá a forrásokat.</p>
      )}
    </main>
  );
}
