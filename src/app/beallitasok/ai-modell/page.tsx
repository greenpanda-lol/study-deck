import type { Metadata } from "next";
import { AiForm } from "@/components/settings";
import { getAiSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "AI modell" };
export const dynamic = "force-dynamic";

export default function AiSettingsPage() {
  const { baseUrl, model, apiKey } = getAiSettings();
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>AI modell</h1></header>
      <section className="card">
        <h2>API</h2>
        <p className="muted">Bármelyik OpenAI-kompatibilis szolgáltató megadható. A beállítás már elmenthető, de a generálás még nem készült el, ezért egyelőre semmi nem használja.</p>
        <AiForm baseUrl={baseUrl} model={model} hasKey={!!apiKey} />
      </section>
      <section className="card">
        <h2>MCP</h2>
        <p className="muted">Később itt csatlakoztathatod a Claude-ot, hogy a saját előfizetéseddel készítsen anyagokat a témaköreidből.</p>
      </section>
    </main>
  );
}
