import { readAudio } from "@/lib/tts";

type Ctx = { params: Promise<{ id: string; readingId: string; key: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id, readingId, key } = await params;
  const mp3 = await readAudio(id, readingId, key);
  if (!mp3) return new Response("Ez a hangfájl nem található.", { status: 404 });
  return new Response(new Uint8Array(mp3), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
