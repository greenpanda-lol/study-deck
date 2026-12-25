import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { ApiError, write } from "@/lib/api";
import { db, filesUnder, getProject } from "@/lib/db";
import { detectType, filePath, MAX_FILE_BYTES, removeFiles } from "@/lib/files";
import { createPages, startReading, unreadPages } from "@/lib/pages";
import { getChoice } from "@/lib/providers";

type Ctx = { params: Promise<{ id: string }> };

/** One file per request; the client sends several files one after another. */
export const POST = write<Ctx>(async (req, { params }) => {
  const { id: projectId } = await params;
  if (!getProject(projectId)) throw new ApiError(404, "Ez a témakör már nem létezik.");

  const tooBig = new ApiError(413, "A fájl nagyobb 50 MB-nál.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 100_000) throw tooBig;
  const upload = (await req.formData().catch(() => null))?.get("file");
  if (!(upload instanceof File)) throw new ApiError(400, "Nem érkezett fájl.");
  if (upload.size > MAX_FILE_BYTES) throw tooBig;

  const bytes = Buffer.from(await upload.arrayBuffer());
  const type = detectType(bytes);
  if (!type) throw new ApiError(415, "Csak JPG, PNG, WebP és PDF tölthető fel.");

  const id = randomUUID();
  const file = `${id}.${type.ext}`;
  await writeFile(filePath(file), bytes);
  try {
    db()
      .prepare("INSERT INTO sources (id, project_id, name, mime, size, file, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, projectId, upload.name.slice(0, 200) || file, type.mime, bytes.length, file, Date.now());
    await createPages({ id, file, mime: type.mime });
  } catch (e) {
    const files = filesUnder("source", id);
    db().prepare("DELETE FROM sources WHERE id = ?").run(id);
    await removeFiles([file, ...files]);
    throw e;
  }
  if (getChoice("reader")) startReading(unreadPages(id));
  return { id };
});
