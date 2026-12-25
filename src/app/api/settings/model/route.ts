import { ApiError, readBody, write } from "@/lib/api";
import { resolveChoice, setChoice } from "@/lib/providers";

/** Chooses the default model for reading pages or for making materials. */
export const PUT = write(async (req) => {
  const body = await readBody(req);
  const choice = resolveChoice(body);
  if (!choice || (body.role !== "reader" && body.role !== "generator")) throw new ApiError(400, "Ez a modell már nem választható.");
  setChoice(body.role, choice);
});
