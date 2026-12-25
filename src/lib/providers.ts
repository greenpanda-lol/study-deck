import { randomUUID } from "node:crypto";
import { ApiError } from "./api";
import { db } from "./db";

/** vision: whether the model accepts images; null when the provider does not say. */
export type Model = { id: string; vision: boolean | null };
export type Provider = { id: string; name: string; baseUrl: string; apiKey: string; models: Model[] };
export type PublicProvider = Omit<Provider, "apiKey"> & { hasKey: boolean };
export type Choice = { providerId: string; model: string };
export type Role = "reader" | "generator";

type Row = { id: string; name: string; base_url: string; api_key: string; models: string };
const toProvider = (r: Row): Provider => ({ id: r.id, name: r.name, baseUrl: r.base_url, apiKey: r.api_key, models: JSON.parse(r.models) });

const listProviders = () => (db().prepare("SELECT * FROM providers ORDER BY created_at, rowid").all() as Row[]).map(toProvider);

export const getProvider = (id: string) => {
  const r = db().prepare("SELECT * FROM providers WHERE id = ?").get(id) as Row | undefined;
  return r && toProvider(r);
};

/** Safe for the browser: the key itself stays on the server. */
export const listPublicProviders = (): PublicProvider[] =>
  listProviders().map(({ apiKey, ...p }) => ({ ...p, hasKey: !!apiKey }));

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function fetchModels(baseUrl: string, apiKey: string): Promise<Model[]> {
  const manual = " Írd be kézzel a modellek nevét, vagy ellenőrizd a címet.";
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError(502, `A szolgáltató nem érhető el.${manual}`);
  }
  if (res.status === 401 || res.status === 403) throw new ApiError(400, "A szolgáltató elutasította az API-kulcsot.");
  const body = res.ok ? await res.json().catch(() => null) : null;
  const models = (Array.isArray(body?.data) ? body.data : []).flatMap((m: Record<string, unknown>) => {
    if (typeof m?.id !== "string") return [];
    const inputs = m.input_modalities ?? (m.architecture as Record<string, unknown> | undefined)?.input_modalities;
    return [{ id: m.id, vision: Array.isArray(inputs) ? inputs.includes("image") : null }];
  });
  if (!models.length) throw new ApiError(502, `A modellek listája nem kérhető le.${manual}`);
  return models;
}

/**
 * Creates or updates a provider. An empty key keeps the saved one, but only while the
 * address stays on the same server, so a key can never be sent to a different host.
 */
export async function saveProvider(body: Record<string, unknown>, id?: string) {
  const old = id ? getProvider(id) : undefined;
  if (id && !old) throw new ApiError(404, "Ez az API már nem létezik.");
  const name = text(body.name);
  if (!name) throw new ApiError(400, "Adj nevet az API-nak.");
  const baseUrl = text(body.baseUrl).replace(/\/+$/, "");
  if (!URL.canParse(baseUrl) || !/^https?:$/.test(new URL(baseUrl).protocol))
    throw new ApiError(400, "Az API címe http:// vagy https:// kezdetű legyen.");
  const sameServer = old && new URL(old.baseUrl).origin === new URL(baseUrl).origin;
  const apiKey = text(body.apiKey) || (sameServer ? old.apiKey : "");

  const typed = [...new Set(text(body.models).split(/[\n,]/).map((m) => m.trim()).filter(Boolean))];
  const models = typed.length
    ? typed.map((m) => old?.models.find((o) => o.id === m) ?? { id: m, vision: null })
    : await fetchModels(baseUrl, apiKey);

  const key = id ?? randomUUID();
  db()
    .prepare(
      `INSERT INTO providers (id, name, base_url, api_key, models, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, base_url = excluded.base_url, api_key = excluded.api_key, models = excluded.models`,
    )
    .run(key, name.slice(0, 80), baseUrl, apiKey, JSON.stringify(models), Date.now());

  if (!getChoice("reader")) {
    const m = models.find((x) => x.vision) ?? models.find((x) => x.vision === null);
    if (m) setChoice("reader", { providerId: key, model: m.id });
  }
  if (!getChoice("generator")) setChoice("generator", { providerId: key, model: models[0].id });
  return { id: key };
}

export const deleteProvider = (id: string) => void db().prepare("DELETE FROM providers WHERE id = ?").run(id);

/** Checks that the chosen model still exists; returns null when it does not. */
export function resolveChoice(c: unknown): Choice | null {
  const { providerId, model } = (c ?? {}) as Partial<Choice>;
  if (typeof providerId !== "string" || typeof model !== "string") return null;
  return getProvider(providerId)?.models.some((m) => m.id === model) ? { providerId, model } : null;
}

export function getChoice(role: Role): Choice | null {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(role) as { value: string } | undefined;
  return row ? resolveChoice(JSON.parse(row.value)) : null;
}

export function setChoice(role: Role, choice: Choice) {
  db()
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    .run(role, JSON.stringify(choice));
}
