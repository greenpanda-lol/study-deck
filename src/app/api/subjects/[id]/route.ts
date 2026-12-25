import { ApiError, readBody, readName, write } from "@/lib/api";
import { db } from "@/lib/db";
import { removeFiles } from "@/lib/files";
import { isColor, isIcon } from "@/lib/subject-style";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = write<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const { name, icon, color } = await readBody(req);
  if (!isIcon(icon) || !isColor(color)) throw new ApiError(400, "Ismeretlen ikon vagy szín.");
  const { changes } = db()
    .prepare("UPDATE subjects SET name = ?, icon = ?, color = ? WHERE id = ?")
    .run(readName(name), icon, color, id);
  if (!changes) throw new ApiError(404, "Ez a tantárgy már nem létezik.");
});

export const DELETE = write<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const files = db()
    .prepare("SELECT s.file FROM sources s JOIN projects p ON p.id = s.project_id WHERE p.subject_id = ?")
    .all(id) as { file: string }[];
  db().prepare("DELETE FROM subjects WHERE id = ?").run(id);
  await removeFiles(files.map((f) => f.file));
});
