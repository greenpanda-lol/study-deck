import { readBody, write } from "@/lib/api";
import { deleteTtsProvider, saveTtsProvider } from "@/lib/tts";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = write<Ctx>(async (req, { params }) => saveTtsProvider(await readBody(req), (await params).id));

export const DELETE = write<Ctx>(async (_req, { params }) => deleteTtsProvider((await params).id));
