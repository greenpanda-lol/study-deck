import { getMaterial } from "@/lib/db";
import { readPptx } from "@/lib/pptx";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const material = getMaterial((await params).id);
  const bytes = material && material.type === "pptx" && material.status === "done" && (await readPptx(material.id));
  if (!bytes) return new Response("A fájl nem található.", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(material.title)}.pptx`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
