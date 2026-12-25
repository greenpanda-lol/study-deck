import { jsonrepair } from "jsonrepair";
import { type Choice, getProvider } from "./providers";

export type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type Message = { role: "system" | "user" | "assistant"; content: string | Part[] };

/** Error text here is shown to the user, so it never includes request details. */
class LlmError extends Error {}

async function call(choice: Choice, messages: Message[], opts: { quick?: boolean; plain?: boolean }): Promise<string> {
  const provider = getProvider(choice.providerId);
  if (!provider) throw new LlmError("A kiválasztott API már nem létezik.");
  const isDeepSeek = /(^|\.)deepseek\.com$/.test(new URL(provider.baseUrl).hostname);
  let res: Response;
  try {
    res = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(provider.apiKey && { Authorization: `Bearer ${provider.apiKey}` }) },
      body: JSON.stringify({
        model: choice.model,
        messages,
        ...(!opts.plain && { response_format: { type: "json_object" } }),
        // DeepSeek reasons by default; copying text off a page does not need it.
        ...(isDeepSeek && opts.quick && { thinking: { type: "disabled" }, max_tokens: 32_000 }),
      }),
      signal: AbortSignal.timeout(10 * 60_000),
    });
  } catch (e) {
    throw new LlmError((e as Error).name === "TimeoutError" ? "Az AI 10 perc alatt sem válaszolt." : `A(z) ${provider.name} nem érhető el.`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // Some providers do not know JSON mode; the prompt asks for JSON anyway.
    if (res.status === 400 && !opts.plain && /response_format|json/i.test(body)) return call(choice, messages, { ...opts, plain: true });
    console.error(`${provider.name} ${res.status}: ${body.slice(0, 500)}`);
    const reason: Record<number, string> = {
      401: "elutasította az API-kulcsot",
      402: "szerint elfogyott az egyenleged",
      404: "nem ismeri ezt a modellt vagy címet",
      429: "túl sok kérést kapott, próbáld később",
    };
    const detail = (() => { try { return String(JSON.parse(body).error?.message ?? "").slice(0, 200); } catch { return ""; } })();
    throw new LlmError(`A(z) ${provider.name} ${reason[res.status] ?? `hibát adott (${res.status})${detail && `: ${detail}`}`}.`);
  }
  const choice0 = (await res.json().catch(() => null))?.choices?.[0];
  if (choice0?.finish_reason === "length") throw new LlmError("Az AI válasza túl hosszú lett, és megszakadt.");
  return typeof choice0?.message?.content === "string" ? choice0.message.content.trim() : "";
}

function parse(raw: string): unknown {
  const json = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(json);
  } catch {
    return JSON.parse(jsonrepair(json));
  }
}

/**
 * Asks for JSON and runs it through `check`, which returns the value or throws a message
 * the model can act on. A bad answer is sent back once for correction.
 */
export async function askJson<T>(choice: Choice, messages: Message[], check: (v: unknown) => T, quick = false): Promise<T> {
  let problem = "";
  let raw = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const retry: Message[] = raw
      ? [{ role: "assistant", content: raw }, { role: "user", content: `That JSON was not usable:\n${problem}\nReturn the complete corrected JSON.` }]
      : [];
    raw = await call(choice, [...messages, ...retry], { quick });
    try {
      if (!raw) throw new Error("The answer was empty.");
      return check(parse(raw));
    } catch (e) {
      problem = (e as Error).message;
    }
  }
  console.error("Unusable model answer:", problem);
  throw new LlmError("Az AI kétszer is hibás formátumú választ adott. Próbáld újra, vagy válassz másik modellt.");
}
