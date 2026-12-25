import { ApiError, write } from "@/lib/api";
import { getPage } from "@/lib/db";
import { startReading } from "@/lib/pages";

type Ctx = { params: Promise<{ id: string }> };

export const POST = write<Ctx>(async (_req, { params }) => {
  const page = getPage((await params).id);
  if (!page) throw new ApiError(404, "Ez az oldal már nem létezik.");
  startReading([page]);
});
