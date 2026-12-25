import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { cover } from "@/components/notebook";
import { PageEditor, RefreshWhile } from "@/components/page-editor";
import { getProject, getSource, getSubject, listFigures, listPages } from "@/lib/db";
import { getChoice } from "@/lib/providers";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getSource((await params).id)?.name };
}

export default async function SourcePage({ params }: Props) {
  const source = getSource((await params).id);
  if (!source) notFound();
  const project = getProject(source.project_id)!;
  const pages = listPages(source.id);
  const figures = listFigures(pages.map((p) => p.id));
  const canRead = !!getChoice("reader");
  return (
    <main className="page page-wide" style={cover(getSubject(project.subject_id)!.color)}>
      <div className="topbar">
        <Link className="back" href={`/temakor/${project.id}`}><Icon name="back" />{project.name}</Link>
      </div>
      <header className="page-head"><h1>{source.name}</h1></header>
      <RefreshWhile busy={pages.some((p) => p.status === "reading")} />
      {pages.map((p) => (
        <PageEditor key={`${p.id}-${p.status}`} page={p} initial={figures.filter((f) => f.page_id === p.id)} canRead={canRead} />
      ))}
    </main>
  );
}
