import { readBody, write } from "@/lib/api";
import { saveTtsProvider } from "@/lib/tts";

export const POST = write(async (req) => saveTtsProvider(await readBody(req)));
