import { write } from "@/lib/api";
import { db } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = write<Ctx>(async (_req, { params }) => void db().prepare("DELETE FROM materials WHERE id = ?").run((await params).id));
