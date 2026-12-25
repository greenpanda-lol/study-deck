export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function refuseCrossSite(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host))
    throw new ApiError(403, "Más webhelyről érkező kérés.");
}

/**
 * Wraps a write handler. There is no login, so requests started by other
 * websites open in the same browser are refused here.
 */
export function write<C>(handler: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      refuseCrossSite(req);
      return Response.json((await handler(req, ctx)) ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Váratlan hiba a szerveren." }, { status: 500 });
    }
  };
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new ApiError(400, "Hibás kérés.");
  return body as Record<string, unknown>;
}

export function readName(v: unknown): string {
  const name = typeof v === "string" ? v.trim() : "";
  if (!name) throw new ApiError(400, "Adj meg egy nevet.");
  if (name.length > 80) throw new ApiError(400, "A név legfeljebb 80 karakter lehet.");
  return name;
}
