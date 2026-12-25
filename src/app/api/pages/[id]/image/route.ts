import { getPage } from "@/lib/db";
import { pageImage } from "@/lib/pages";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const page = getPage((await params).id);
  if (!page) return new Response("Az oldal nem található.", { status: 404 });
  const small = new URL(req.url).searchParams.has("small");
  return new Response(new Uint8Array(await pageImage(page, small ? 240 : 2000)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
