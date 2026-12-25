import { ApiError, readBody, readName, write } from "@/lib/api";
import { db, listSources } from "@/lib/db";
import { removeFiles } from "@/lib/files";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = write<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const { name } = await readBody(req);
  const { changes } = db().prepare("UPDATE projects SET name = ? WHERE id = ?").run(readName(name), id);
  if (!changes) throw new ApiError(404, "Ez a témakör már nem létezik.");
});

export const DELETE = write<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const files = listSources(id).map((s) => s.file);
  db().prepare("DELETE FROM projects WHERE id = ?").run(id);
  await removeFiles(files);
});
