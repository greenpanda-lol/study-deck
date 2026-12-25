import { readFile } from "node:fs/promises";
import { avatarPath, getHead, removeAvatar, setHead, slugify } from "@/lib/avatars";
import { write } from "@/lib/api";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  // A name that is not a plain slug cannot name a file here, so it is simply missing.
  const png = slug === slugify(slug) ? await readFile(avatarPath(slug)).catch(() => null) : null;
  if (!png) return new Response("Ez a logó nem található.", { status: 404 });
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}

export const DELETE = write<Ctx>(async (_req, { params }) => {
  const { slug } = await params;
  await removeAvatar(slug);
  if (getHead() === slug) setHead("auto");
});
