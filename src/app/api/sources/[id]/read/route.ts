import { write } from "@/lib/api";
import { startReading, unreadPages } from "@/lib/pages";

type Ctx = { params: Promise<{ id: string }> };

export const POST = write<Ctx>(async (_req, { params }) => startReading(unreadPages((await params).id)));
