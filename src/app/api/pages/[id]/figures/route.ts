import { randomUUID } from "node:crypto";
import { ApiError, write } from "@/lib/api";
import { db, getPage } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** Adds a frame in the middle of the page for the user to position. */
export const POST = write<Ctx>(async (_req, { params }) => {
  const page = getPage((await params).id);
  if (!page) throw new ApiError(404, "Ez az oldal már nem létezik.");
  const id = randomUUID();
  db()
    .prepare("INSERT INTO figures (id, page_id, x, y, w, h, caption, description, labels) VALUES (?, ?, 0.25, 0.35, 0.5, 0.3, '', '', '[]')")
    .run(id, page.id);
  return { id };
});
