import { db } from "./db";

type AiSettings = { baseUrl: string; model: string; apiKey: string };

const DEFAULTS: AiSettings = { baseUrl: "https://api.deepseek.com", model: "deepseek-flash", apiKey: "" };

/** Contains the API key: server side only, never pass it to a client component. */
export function getAiSettings(): AiSettings {
  const row = db().prepare("SELECT value FROM settings WHERE key = 'ai'").get() as { value: string } | undefined;
  return row ? { ...DEFAULTS, ...JSON.parse(row.value) } : DEFAULTS;
}

export function saveAiSettings(settings: AiSettings) {
  db()
    .prepare("INSERT INTO settings (key, value) VALUES ('ai', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    .run(JSON.stringify(settings));
}
