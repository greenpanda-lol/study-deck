import { randomUUID } from "node:crypto";
import { ApiError, readBody, readName, write } from "@/lib/api";
import { db, getSubject } from "@/lib/db";

export const POST = write(async (req) => {
  const { name, subjectId } = await readBody(req);
  if (typeof subjectId !== "string" || !getSubject(subjectId))
    throw new ApiError(404, "Ez a tantárgy már nem létezik.");
  const id = randomUUID();
  db()
    .prepare("INSERT INTO projects (id, subject_id, name, created_at) VALUES (?, ?, ?, ?)")
    .run(id, subjectId, readName(name), Date.now());
  return { id };
});
