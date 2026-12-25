import { ApiError, readBody, write } from "@/lib/api";
import { db } from "@/lib/db";

/** Takes every subject id in the new order. */
export const PUT = write(async (req) => {
  const { ids } = await readBody(req);
  const known = new Set((db().prepare("SELECT id FROM subjects").all() as { id: string }[]).map((s) => s.id));
  if (!Array.isArray(ids) || ids.length !== known.size || new Set(ids).size !== ids.length || !ids.every((id) => known.has(id)))
    throw new ApiError(409, "A tantárgyak közben megváltoztak. Frissítsd az oldalt.");
  db()
    .prepare("UPDATE subjects SET position = (SELECT key FROM json_each(?) WHERE value = subjects.id)")
    .run(JSON.stringify(ids));
});
