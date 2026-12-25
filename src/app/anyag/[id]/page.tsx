import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { cover } from "@/components/notebook";
import { Player, type PlayerFigure } from "@/components/player";
import { Quiz } from "@/components/quiz";
import { Timeline } from "@/components/timeline";
import { getHead, headFor } from "@/lib/avatars";
import { getMaterial, getPage, getProject, getSubject, listReadings } from "@/lib/db";
import { figureUrl } from "@/lib/figure-url";
import { type Deck, type Quiz as QuizData, type Timeline as TimelineData, topicFigures } from "@/lib/materials";

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getMaterial((await params).id)?.title };
}

function figureMap(projectId: string, used: Set<string>) {
  const figures: Record<string, PlayerFigure> = {};
  for (const f of topicFigures(projectId)) {
    if (!used.has(f.id)) continue;
    const page = getPage(f.page_id)!;
    const inside = (v: number) => Math.min(1, Math.max(0, v));
    figures[f.id] = {
      src: figureUrl(f),
      caption: f.caption,
      ratio: (f.w * page.width) / (f.h * page.height),
      labels: f.labels.map((l) => ({ text: l.text, x: inside((l.x - f.x) / f.w), y: inside((l.y - f.y) / f.h) })),
    };
  }
  return figures;
}

export default async function MaterialPage({ params }: Props) {
  const material = getMaterial((await params).id);
  if (material?.status !== "done") notFound();
  const project = getProject(material.project_id)!;
  const backHref = `/temakor/${project.id}`;

  if (material.type === "idovonal") {
    const { events } = JSON.parse(material.data) as Pick<TimelineData, "events">;
    const used = new Set(events.flatMap((e) => (e.figure ? [e.figure] : [])));
    return (
      <main style={cover(getSubject(project.subject_id)!.color)}>
        <Timeline title={material.title} events={events} figures={figureMap(project.id, used)} backHref={backHref} />
      </main>
    );
  }

  if (material.type === "kviz") {
    const { questions } = JSON.parse(material.data) as Pick<QuizData, "questions">;
    return (
      <main style={cover(getSubject(project.subject_id)!.color)}>
        <Quiz title={material.title} questions={questions} backHref={backHref} />
      </main>
    );
  }

  if (material.type === "pptx") {
    const { bytes } = JSON.parse(material.data) as { bytes: number };
    return (
      <main style={cover(getSubject(project.subject_id)!.color)}>
        <div className="pptx-view">
          <header className="player-bar">
            <Link className="icon-btn" href={backHref} aria-label="Bezárás"><Icon name="close" /></Link>
          </header>
          <div className="pptx-card">
            <Icon name="pptx" />
            <h1>{material.title}</h1>
            <p className="muted">PowerPoint (.pptx) · {fileSize(bytes)}</p>
            <a className="btn" href={`/api/materials/${material.id}/file`} download>Letöltés</a>
          </div>
        </div>
      </main>
    );
  }

  const { slides } = JSON.parse(material.data) as Pick<Deck, "slides">;
  const used = new Set(slides.flatMap((s) => s.blocks.flatMap((b) => (b.type === "figure" ? b.figure : []))));
  return (
    <main style={cover(getSubject(project.subject_id)!.color)}>
      <Player
        title={material.title}
        slides={slides}
        figures={figureMap(project.id, used)}
        backHref={backHref}
        head={headFor(material.origin)}
        withFigure={getHead() !== "none"}
        materialId={material.id}
        readings={listReadings(material.id)}
      />
    </main>
  );
}
