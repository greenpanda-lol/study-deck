import { ApiError, readBody, write } from "@/lib/api";
import { INSTRUCTION_KINDS, type InstructionKind, saveInstructions } from "@/lib/instructions";

export const PUT = write(async (req) => {
  const { kind, text } = await readBody(req);
  if (!INSTRUCTION_KINDS.includes(kind as InstructionKind)) throw new ApiError(400, "Ismeretlen instrukciótípus.");
  if (typeof text !== "string" || text.length > 10_000) throw new ApiError(400, "Az instrukció legfeljebb 10 000 karakter lehet.");
  saveInstructions(kind as InstructionKind, text.trim());
});
