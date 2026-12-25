import { randomUUID } from "node:crypto";
import { ApiError, readBody, readName, write } from "@/lib/api";
import { db } from "@/lib/db";
import { isColor, isIcon } from "@/lib/subject-style";

export const POST = write(async (req) => {
  const { name, icon, color } = await readBody(req);
  if (!isIcon(icon) || !isColor(color)) throw new ApiError(400, "Ismeretlen ikon vagy szín.");
  const id = randomUUID();
  db()
    .prepare(
      `INSERT INTO subjects (id, name, icon, color, created_at, position)
       VALUES (?, ?, ?, ?, ?, (SELECT coalesce(max(position), 0) + 1 FROM subjects))`,
    )
    .run(id, readName(name), icon, color, Date.now());
  return { id };
});
