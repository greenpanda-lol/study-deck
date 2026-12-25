import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cover } from "@/components/notebook";
import { Player, type PlayerFigure } from "@/components/player";
import { getHead, headFor } from "@/lib/avatars";
import { getMaterial, getPage, getProject, getSubject } from "@/lib/db";
import { figureUrl } from "@/lib/figure-url";
import { type Deck, topicFigures } from "@/lib/materials";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getMaterial((await params).id)?.title };
}

export default async function MaterialPage({ params }: Props) {
  const material = getMaterial((await params).id);
  if (material?.status !== "done") notFound();
  const project = getProject(material.project_id)!;
  const { slides } = JSON.parse(material.data) as Pick<Deck, "slides">;
  const used = new Set(slides.flatMap((s) => s.blocks.flatMap((b) => (b.type === "figure" ? b.figure : []))));
  const figures: Record<string, PlayerFigure> = {};
  for (const f of topicFigures(project.id)) {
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
  return (
    <main style={cover(getSubject(project.subject_id)!.color)}>
      <Player
        title={material.title}
        slides={slides}
        figures={figures}
        backHref={`/temakor/${project.id}`}
        head={headFor(material.origin)}
        withFigure={getHead() !== "none"}
        materialId={material.id}
        audioStatus={material.audio_status}
        audioError={material.audio_error}
      />
    </main>
  );
}
