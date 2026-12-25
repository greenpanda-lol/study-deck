import { ApiError, readBody, write } from "@/lib/api";
import { getAiSettings, saveAiSettings } from "@/lib/settings";

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** An empty apiKey keeps the saved one, but only while the address stays on the same server. */
export const PUT = write(async (req) => {
  const body = await readBody(req);
  const baseUrl = text(body.baseUrl).replace(/\/+$/, "");
  const model = text(body.model);
  if (!URL.canParse(baseUrl) || !/^https?:$/.test(new URL(baseUrl).protocol))
    throw new ApiError(400, "Az API címe http:// vagy https:// kezdetű legyen.");
  if (!model) throw new ApiError(400, "Add meg a modell nevét.");
  const old = getAiSettings();
  const sameServer = new URL(old.baseUrl).origin === new URL(baseUrl).origin;
  const apiKey = text(body.apiKey) || (sameServer && !body.removeKey ? old.apiKey : "");
  saveAiSettings({ baseUrl, model, apiKey });
});
