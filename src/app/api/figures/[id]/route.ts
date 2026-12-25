import { ApiError, readBody, write } from "@/lib/api";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = write<Ctx>(async (req, { params }) => {
  const { x, y, w, h, caption } = await readBody(req);
  const nums = [x, y, w, h] as number[];
  if (!nums.every((n) => typeof n === "number" && n >= 0 && n <= 1) || nums[2] < 0.01 || nums[3] < 0.01 || nums[0] + nums[2] > 1.001 || nums[1] + nums[3] > 1.001)
    throw new ApiError(400, "Hibás keret.");
  if (typeof caption !== "string") throw new ApiError(400, "Hibás felirat.");
  const { changes } = db()
    .prepare("UPDATE figures SET x = ?, y = ?, w = ?, h = ?, caption = ? WHERE id = ?")
    .run(...nums, caption.trim().slice(0, 300), (await params).id);
  if (!changes) throw new ApiError(404, "Ez az ábra már nem létezik.");
});

export const DELETE = write<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  if (db().prepare("SELECT 1 FROM materials WHERE instr(data, ?)").get(id))
    throw new ApiError(409, "Ezt az ábrát egy kész anyag használja, ezért nem törölhető.");
  db().prepare("DELETE FROM figures WHERE id = ?").run(id);
});
