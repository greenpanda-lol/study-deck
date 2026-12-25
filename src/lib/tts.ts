import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "./api";
import { DATA_DIR, db, getMaterial } from "./db";
import type { Deck } from "./materials";

export type Voice = { id: string; name: string };
export type TtsProvider = { id: string; name: string; baseUrl: string; apiKey: string; voices: Voice[] };
export type PublicTtsProvider = Omit<TtsProvider, "apiKey"> & { hasKey: boolean };
export type TtsChoice = { providerId: string; voiceId: string };

type Row = { id: string; name: string; base_url: string; api_key: string; voices: string };
const toProvider = (r: Row): TtsProvider => ({ id: r.id, name: r.name, baseUrl: r.base_url, apiKey: r.api_key, voices: JSON.parse(r.voices) });

const listTtsProviders = () => (db().prepare("SELECT * FROM tts_providers ORDER BY created_at, rowid").all() as Row[]).map(toProvider);

export const getTtsProvider = (id: string) => {
  const r = db().prepare("SELECT * FROM tts_providers WHERE id = ?").get(id) as Row | undefined;
  return r && toProvider(r);
};

/** Safe for the browser: the key itself stays on the server. */
export const listPublicTtsProviders = (): PublicTtsProvider[] =>
  listTtsProviders().map(({ apiKey, ...p }) => ({ ...p, hasKey: !!apiKey }));

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

async function fetchVoices(baseUrl: string, apiKey: string): Promise<Voice[]> {
  const manual = " Írd be kézzel a hangok azonosítóját, vagy ellenőrizd a címet.";
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/v1/voices`, { headers: apiKey ? { "xi-api-key": apiKey } : {}, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new ApiError(502, `A szolgáltató nem érhető el.${manual}`);
  }
  if (res.status === 401 || res.status === 403) throw new ApiError(400, "A szolgáltató elutasította az API-kulcsot.");
  const body = res.ok ? await res.json().catch(() => null) : null;
  const voices = (Array.isArray(body?.voices) ? body.voices : []).flatMap((v: Record<string, unknown>) =>
    typeof v?.voice_id === "string" ? [{ id: v.voice_id, name: typeof v.name === "string" ? v.name : v.voice_id }] : [],
  );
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
      return { id, name };
    });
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

  const key = id ?? randomUUID();
  db()
    .prepare(
      `INSERT INTO tts_providers (id, name, base_url, api_key, voices, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, base_url = excluded.base_url, api_key = excluded.api_key, voices = excluded.voices`,
    )
    .run(key, name.slice(0, 80), baseUrl, apiKey, JSON.stringify(voices), Date.now());

  if (!getTtsChoice()) setTtsChoice({ providerId: key, voiceId: voices[0].id });
  return { id: key };
}

export const deleteTtsProvider = (id: string) => void db().prepare("DELETE FROM tts_providers WHERE id = ?").run(id);

/** Checks that the chosen voice still exists; returns null when it does not. */
export function resolveTtsChoice(c: unknown): TtsChoice | null {
  const { providerId, voiceId } = (c ?? {}) as Partial<TtsChoice>;
  if (typeof providerId !== "string" || typeof voiceId !== "string") return null;
  return getTtsProvider(providerId)?.voices.some((v) => v.id === voiceId) ? { providerId, voiceId } : null;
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
const audioPath = (materialId: string, key: string) => path.join(AUDIO_DIR, materialId, `${key}.mp3`);

export async function readAudio(materialId: string, key: string) {
  if (!/^\d+-\d+$/.test(key)) return null;
  return readFile(audioPath(materialId, key)).catch(() => null);
}

async function speak(choice: TtsChoice, say: string): Promise<Buffer> {
  const provider = getTtsProvider(choice.providerId);
  if (!provider) throw new Error("A kiválasztott felolvasó API már nem létezik.");
  let res: Response;
  try {
    res = await fetch(`${provider.baseUrl}/v1/text-to-speech/${choice.voiceId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(provider.apiKey && { "xi-api-key": provider.apiKey }) },
      body: JSON.stringify({ text: say, model_id: "eleven_multilingual_v2" }),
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

/** Reads every step of a finished material aloud in the background; the player polls until it is ready. */
export function startSpeaking(materialId: string) {
  const m = getMaterial(materialId);
  if (!m || m.status !== "done") throw new ApiError(400, "Az anyag még nem készült el.");
  const choice = getTtsChoice();
  if (!choice) throw new ApiError(400, "Válassz felolvasó hangot. API-t a Beállítások › Felolvasás oldalon adhatsz hozzá.");
  const deck = JSON.parse(m.data) as Pick<Deck, "slides">;
  const keys = speechKeys(deck);
  if (!keys.length) throw new ApiError(400, "Ennek az anyagnak nincs felolvasható szövege.");

  db().prepare("UPDATE materials SET audio_status = 'generating', audio_error = '' WHERE id = ?").run(materialId);

  void (async () => {
    try {
      await rm(path.join(AUDIO_DIR, materialId), { recursive: true, force: true });
      await mkdir(path.join(AUDIO_DIR, materialId), { recursive: true });
      for (const key of keys) {
        // Deleted while it was being read aloud: stop quietly.
        if (!getMaterial(materialId)) return;
        const [i, j] = key.split("-").map(Number);
        const mp3 = await speak(choice, deck.slides[i].steps[j].say);
        await writeFile(audioPath(materialId, key), mp3);
      }
      if (getMaterial(materialId)) db().prepare("UPDATE materials SET audio_status = 'done' WHERE id = ?").run(materialId);
    } catch (e) {
      console.error(e);
      if (getMaterial(materialId)) db().prepare("UPDATE materials SET audio_status = 'error', audio_error = ? WHERE id = ?").run((e as Error).message, materialId);
    }
  })();
}
