import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "./api";
import { DATA_DIR, db, getMaterial } from "./db";
import type { Deck } from "./materials";

/** `languages` are the ones this voice is known to work well in, when the service says; often empty. */
export type Voice = { id: string; name: string; languages: string[] };
export type TtsLanguage = { code: string; name: string };
export type TtsModel = { id: string; name: string; languages: TtsLanguage[] };
export type TtsProvider = { id: string; name: string; baseUrl: string; apiKey: string; voices: Voice[]; models: TtsModel[] };
export type PublicTtsProvider = Omit<TtsProvider, "apiKey"> & { hasKey: boolean };
/** languageCode is ISO 639-1 (or the model's own code), or "" to let the model detect it from the text. */
export type TtsChoice = { providerId: string; voiceId: string; modelId: string; languageCode: string };

type Row = { id: string; name: string; base_url: string; api_key: string; voices: string; models: string };
const toProvider = (r: Row): TtsProvider => ({
  id: r.id,
  name: r.name,
  baseUrl: r.base_url,
  apiKey: r.api_key,
  voices: JSON.parse(r.voices),
  models: JSON.parse(r.models),
});

const listTtsProviders = () => (db().prepare("SELECT * FROM tts_providers ORDER BY created_at, rowid").all() as Row[]).map(toProvider);

export const getTtsProvider = (id: string) => {
  const r = db().prepare("SELECT * FROM tts_providers WHERE id = ?").get(id) as Row | undefined;
  return r && toProvider(r);
};

/** Safe for the browser: the key itself stays on the server. */
export const listPublicTtsProviders = (): PublicTtsProvider[] =>
  listTtsProviders().map(({ apiKey, ...p }) => ({ ...p, hasKey: !!apiKey }));

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Voices, with the languages each one lists as a label or a verified language (ElevenLabs' /v2/voices, paged). */
async function fetchVoices(baseUrl: string, apiKey: string): Promise<Voice[]> {
  const manual = " Írd be kézzel a hangok azonosítóját, vagy ellenőrizd a címet.";
  const headers: Record<string, string> = apiKey ? { "xi-api-key": apiKey } : {};
  const voices: Voice[] = [];
  let pageToken = "";
  for (let page = 0; page < 10; page++) {
    const url = new URL(`${baseUrl}/v2/voices`);
    url.searchParams.set("page_size", "100");
    if (pageToken) url.searchParams.set("next_page_token", pageToken);
    let res: Response;
    try {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
    } catch {
      throw new ApiError(502, `A szolgáltató nem érhető el.${manual}`);
    }
    if (res.status === 401 || res.status === 403) throw new ApiError(400, "A szolgáltató elutasította az API-kulcsot.");
    if (!res.ok) break;
    const body = await res.json().catch(() => null);
    for (const v of Array.isArray(body?.voices) ? body.voices : []) {
      if (typeof v?.voice_id !== "string") continue;
      const languages = new Set<string>();
      if (typeof v.labels?.language === "string") languages.add(v.labels.language);
      for (const vl of Array.isArray(v.verified_languages) ? v.verified_languages : [])
        if (typeof vl?.language === "string") languages.add(vl.language);
      voices.push({ id: v.voice_id, name: typeof v.name === "string" ? v.name : v.voice_id, languages: [...languages] });
    }
    if (!body?.has_more || typeof body?.next_page_token !== "string") break;
    pageToken = body.next_page_token;
  }
  if (!voices.length) throw new ApiError(502, `A hangok listája nem kérhető le.${manual}`);
  return voices;
}

/** Parses the manual voices textarea: one per line, an id and optionally a name after a space. */
function parseVoices(raw: string): Voice[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const sp = line.indexOf(" ");
      const id = sp < 0 ? line : line.slice(0, sp);
      const name = sp < 0 ? line : line.slice(sp + 1).trim() || id;
      return { id, name, languages: [] };
    });
}

/**
 * The models this service offers, each with the languages it can read aloud in: the same voice can
 * speak any of them, so the model (not the voice) is what decides which languages are available.
 */
async function fetchModels(baseUrl: string, apiKey: string): Promise<TtsModel[]> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/v1/models`, {
      headers: apiKey ? { "xi-api-key": apiKey } : {},
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError(502, "A szolgáltató nem érhető el. Ellenőrizd a címet.");
  }
  if (res.status === 401 || res.status === 403) throw new ApiError(400, "A szolgáltató elutasította az API-kulcsot.");
  const body = res.ok ? await res.json().catch(() => null) : null;
  const models = (Array.isArray(body) ? body : []).flatMap((m: Record<string, unknown>) => {
    if (typeof m?.model_id !== "string" || m.can_do_text_to_speech === false) return [];
    const languages = (Array.isArray(m.languages) ? m.languages : []).flatMap((l: Record<string, unknown>) =>
      typeof l?.language_id === "string" ? [{ code: l.language_id, name: typeof l.name === "string" ? l.name : l.language_id }] : [],
    );
    return [{ id: m.model_id, name: typeof m.name === "string" ? m.name : m.model_id, languages }];
  });
  if (!models.length) throw new ApiError(502, "A modellek listája nem kérhető le. Ellenőrizd a címet.");
  return models;
}

/**
 * Creates or updates a TTS provider. An empty key keeps the saved one, but only while the
 * address stays on the same server, so a key can never be sent to a different host.
 */
export async function saveTtsProvider(body: Record<string, unknown>, id?: string) {
  const old = id ? getTtsProvider(id) : undefined;
  if (id && !old) throw new ApiError(404, "Ez az API már nem létezik.");
  const name = text(body.name);
  if (!name) throw new ApiError(400, "Adj nevet az API-nak.");
  const baseUrl = (text(body.baseUrl) || "https://api.elevenlabs.io").replace(/\/+$/, "");
  if (!URL.canParse(baseUrl) || !/^https?:$/.test(new URL(baseUrl).protocol))
    throw new ApiError(400, "Az API címe http:// vagy https:// kezdetű legyen.");
  const sameServer = old && new URL(old.baseUrl).origin === new URL(baseUrl).origin;
  const apiKey = text(body.apiKey) || (sameServer ? old.apiKey : "");

  const typed = parseVoices(text(body.voices));
  const voices = typed.length ? typed : await fetchVoices(baseUrl, apiKey);
  const models = await fetchModels(baseUrl, apiKey);

  const key = id ?? randomUUID();
  db()
    .prepare(
      `INSERT INTO tts_providers (id, name, base_url, api_key, voices, models, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, base_url = excluded.base_url, api_key = excluded.api_key, voices = excluded.voices, models = excluded.models`,
    )
    .run(key, name.slice(0, 80), baseUrl, apiKey, JSON.stringify(voices), JSON.stringify(models), Date.now());

  if (!getTtsChoice()) setTtsChoice({ providerId: key, voiceId: voices[0].id, modelId: models[0].id, languageCode: "" });
  return { id: key };
}

export const deleteTtsProvider = (id: string) => void db().prepare("DELETE FROM tts_providers WHERE id = ?").run(id);

/** Checks that the chosen voice, model and language still exist; returns null when they do not. */
export function resolveTtsChoice(c: unknown): TtsChoice | null {
  const { providerId, voiceId, modelId, languageCode } = (c ?? {}) as Partial<TtsChoice>;
  if (typeof providerId !== "string" || typeof voiceId !== "string" || typeof modelId !== "string" || typeof languageCode !== "string") return null;
  const provider = getTtsProvider(providerId);
  if (!provider?.voices.some((v) => v.id === voiceId)) return null;
  const model = provider.models.find((m) => m.id === modelId);
  if (!model) return null;
  if (languageCode && !model.languages.some((l) => l.code === languageCode)) return null;
  return { providerId, voiceId, modelId, languageCode };
}

export function getTtsChoice(): TtsChoice | null {
  const row = db().prepare("SELECT value FROM settings WHERE key = 'tts'").get() as { value: string } | undefined;
  return row ? resolveTtsChoice(JSON.parse(row.value)) : null;
}

export function setTtsChoice(choice: TtsChoice) {
  db().prepare("INSERT INTO settings (key, value) VALUES ('tts', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(JSON.stringify(choice));
}

const AUDIO_DIR = path.join(DATA_DIR, "audio");
const keyOf = (slide: number, step: number) => `${slide}-${step}`;
const audioPath = (materialId: string, readingId: string, key: string) => path.join(AUDIO_DIR, materialId, readingId, `${key}.mp3`);

export async function readAudio(materialId: string, readingId: string, key: string) {
  if (!/^\d+-\d+$/.test(key)) return null;
  return readFile(audioPath(materialId, readingId, key)).catch(() => null);
}

async function speak(choice: TtsChoice, say: string): Promise<Buffer> {
  const provider = getTtsProvider(choice.providerId);
  if (!provider) throw new Error("A kiválasztott felolvasó API már nem létezik.");
  let res: Response;
  try {
    res = await fetch(`${provider.baseUrl}/v1/text-to-speech/${choice.voiceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(provider.apiKey && { "xi-api-key": provider.apiKey }) },
      body: JSON.stringify({ text: say, model_id: choice.modelId, ...(choice.languageCode && { language_code: choice.languageCode }) }),
      signal: AbortSignal.timeout(2 * 60_000),
    });
  } catch {
    throw new Error(`A(z) ${provider.name} nem érhető el.`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`${provider.name} ${res.status}: ${body.slice(0, 500)}`);
    const reason: Record<number, string> = {
      401: "elutasította az API-kulcsot",
      429: "túl sok kérést kapott, próbáld később",
    };
    throw new Error(`A(z) ${provider.name} ${reason[res.status] ?? `hibát adott (${res.status})`}.`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/** Every step that has something to say, as "slide-step" keys in slide order. */
export function speechKeys(deck: Pick<Deck, "slides">): string[] {
  return deck.slides.flatMap((s, i) => s.steps.flatMap((st, j) => (st.say.trim() ? [keyOf(i, j)] : [])));
}

/**
 * Reads every step of a finished material aloud in the background, as a new reading alongside
 * any earlier ones; the player polls until it is ready. Returns the new reading's id.
 */
export function startSpeaking(materialId: string) {
  const m = getMaterial(materialId);
  if (!m || m.status !== "done") throw new ApiError(400, "Az anyag még nem készült el.");
  const choice = getTtsChoice();
  if (!choice) throw new ApiError(400, "Válassz felolvasó hangot. API-t a Beállítások › Felolvasás oldalon adhatsz hozzá.");
  const deck = JSON.parse(m.data) as Pick<Deck, "slides">;
  const keys = speechKeys(deck);
  if (!keys.length) throw new ApiError(400, "Ennek az anyagnak nincs felolvasható szövege.");

  const readingId = randomUUID();
  db().prepare("INSERT INTO readings (id, material_id, status, created_at) VALUES (?, ?, 'generating', ?)").run(readingId, materialId, Date.now());

  void (async () => {
    try {
      await mkdir(path.join(AUDIO_DIR, materialId, readingId), { recursive: true });
      for (const key of keys) {
        // Deleted while it was being read aloud: stop quietly.
        if (!getMaterial(materialId)) return;
        const [i, j] = key.split("-").map(Number);
        const mp3 = await speak(choice, deck.slides[i].steps[j].say);
        await writeFile(audioPath(materialId, readingId, key), mp3);
      }
      if (getMaterial(materialId)) db().prepare("UPDATE readings SET status = 'done' WHERE id = ?").run(readingId);
    } catch (e) {
      console.error(e);
      if (getMaterial(materialId)) db().prepare("UPDATE readings SET status = 'error', error = ? WHERE id = ?").run((e as Error).message, readingId);
    }
  })();
  return { id: readingId };
}
