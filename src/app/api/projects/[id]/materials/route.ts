import { ApiError, readBody, write } from "@/lib/api";
import { QUIZ_DIFFICULTIES, type QuizDifficulty, startGenerating } from "@/lib/materials";
import { resolveChoice } from "@/lib/providers";

type Ctx = { params: Promise<{ id: string }> };

export const POST = write<Ctx>(async (req, { params }) => {
  const body = await readBody(req);
  if (body.type !== "prezenter" && body.type !== "prezentacio" && body.type !== "idovonal" && body.type !== "kviz")
    throw new ApiError(400, "Ez a típus még nem készíthető.");
  const choice = resolveChoice(body);
  if (!choice) throw new ApiError(400, "Válassz modellt. API-t a Beállítások › AI modell oldalon adhatsz hozzá.");
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";
  const quiz =
    body.type === "kviz"
      ? {
          count: Math.min(60, Math.max(1, Math.round(Number(body.count)) || 10)),
          difficulty: (QUIZ_DIFFICULTIES as readonly unknown[]).includes(body.difficulty) ? (body.difficulty as QuizDifficulty) : "kozepes",
        }
      : undefined;
  return startGenerating((await params).id, body.type, choice, note, body.tts === true, quiz);
});
