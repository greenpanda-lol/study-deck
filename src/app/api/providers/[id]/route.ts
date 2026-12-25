import { readBody, write } from "@/lib/api";
import { deleteProvider, saveProvider } from "@/lib/providers";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = write<Ctx>(async (req, { params }) => saveProvider(await readBody(req), (await params).id));

export const DELETE = write<Ctx>(async (_req, { params }) => deleteProvider((await params).id));
