import { readFile } from "node:fs/promises";
import { write } from "@/lib/api";
import { db, filesUnder, getSource } from "@/lib/db";
import { filePath, removeFiles } from "@/lib/files";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const source = getSource((await params).id);
  const bytes = source && (await readFile(filePath(source.file)).catch(() => null));
  if (!source || !bytes) return new Response("A fájl nem található.", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": source.mime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(source.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

export const DELETE = write<Ctx>(async (_req, { params }) => {
  const source = getSource((await params).id);
  if (!source) return;
  const files = filesUnder("source", source.id);
  db().prepare("DELETE FROM sources WHERE id = ?").run(source.id);
  await removeFiles(files);
});
