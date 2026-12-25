import { ApiError, readBody, write } from "@/lib/api";
import { startGenerating } from "@/lib/materials";
import { resolveChoice } from "@/lib/providers";

type Ctx = { params: Promise<{ id: string }> };

export const POST = write<Ctx>(async (req, { params }) => {
  const body = await readBody(req);
  if (body.type !== "prezenter" && body.type !== "prezentacio" && body.type !== "idovonal") throw new ApiError(400, "Ez a típus még nem készíthető.");
  const choice = resolveChoice(body);
  if (!choice) throw new ApiError(400, "Válassz modellt. API-t a Beállítások › AI modell oldalon adhatsz hozzá.");
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";
  return startGenerating((await params).id, body.type, choice, note, body.tts === true);
});
