import { readBody, write } from "@/lib/api";
import { saveProvider } from "@/lib/providers";

export const POST = write(async (req) => saveProvider(await readBody(req)));
