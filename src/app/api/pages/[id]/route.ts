import { ApiError, readBody, write } from "@/lib/api";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = write<Ctx>(async (req, { params }) => {
  const { text } = await readBody(req);
  if (typeof text !== "string" || text.length > 200_000) throw new ApiError(400, "Hibás szöveg.");
  const { changes } = db().prepare("UPDATE pages SET text = ?, status = 'done', error = '' WHERE id = ?").run(text, (await params).id);
  if (!changes) throw new ApiError(404, "Ez az oldal már nem létezik.");
});
