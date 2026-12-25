import { getFigure, getPage } from "@/lib/db";
import { figureImage } from "@/lib/pages";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const figure = getFigure((await params).id);
  if (!figure) return new Response("Az ábra nem található.", { status: 404 });
  return new Response(new Uint8Array(await figureImage(figure, getPage(figure.page_id)!)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
