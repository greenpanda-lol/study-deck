import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectActions } from "@/components/dialogs";
import { Icon, SubjectIcon } from "@/components/icons";
import { cover } from "@/components/notebook";
import { Workspace } from "@/components/workspace";
import { getProject, getSubject, listMaterials, listSources } from "@/lib/db";
import { getChoice, listPublicProviders } from "@/lib/providers";
import { getTtsChoice } from "@/lib/tts";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getProject((await params).id)?.name };
}

export default async function TopicPage({ params }: Props) {
  const project = getProject((await params).id);
  if (!project) notFound();
  const subject = getSubject(project.subject_id)!;
  return (
    <main className="page page-wide" style={cover(subject.color)}>
      <div className="topbar">
        <Link className="back" href={`/tantargy/${subject.id}`}><Icon name="back" />{subject.name}</Link>
        <ProjectActions project={project} />
      </div>
      <header className="page-head">
        <span className="badge"><SubjectIcon name={subject.icon} /></span>
        <h1>{project.name}</h1>
      </header>
      <Workspace
        projectId={project.id}
        sources={listSources(project.id)}
        materials={listMaterials(project.id)}
        providers={listPublicProviders()}
        generator={getChoice("generator")}
        hasReader={!!getChoice("reader")}
        ttsReady={!!getTtsChoice()}
      />
    </main>
  );
}
