import { ApiError, readBody, write } from "@/lib/api";
import { resolveTtsChoice, setTtsChoice } from "@/lib/tts";

/** Chooses the default voice for reading study material aloud. */
export const PUT = write(async (req) => {
  const choice = resolveTtsChoice(await readBody(req));
  if (!choice) throw new ApiError(400, "Ez a hang már nem választható.");
  setTtsChoice(choice);
});
