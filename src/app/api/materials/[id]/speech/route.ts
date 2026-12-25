import { write } from "@/lib/api";
import { startSpeaking } from "@/lib/tts";

type Ctx = { params: Promise<{ id: string }> };

/** Starts (or restarts) reading a finished material's steps aloud, in the background. */
export const POST = write<Ctx>(async (_req, { params }) => void startSpeaking((await params).id));
