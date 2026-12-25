import type { Metadata } from "next";
import { DefaultVoice, TtsProviderList } from "@/components/tts-settings";
import { getTtsChoice, listPublicTtsProviders } from "@/lib/tts";

export const metadata: Metadata = { title: "Felolvasás" };

export default async function TtsSettingsPage() {
  const providers = listPublicTtsProviders();
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>Felolvasás</h1></header>
      <section className="card">
        <h2>API-k</h2>
        <p className="muted">Egy felolvasó API (például ElevenLabs) mondja fel a prezenter szövegbuborékait. Nem kötelező: enélkül is működik minden, csak hang nélkül.</p>
        {!providers.length && <p className="muted">Adj hozzá egy API-kulcsot, hogy felolvastathasd az anyagaidat.</p>}
        <TtsProviderList providers={providers} />
      </section>
      {providers.length > 0 && (
        <section className="card">
          <h2>Melyik hang mondja?</h2>
          <DefaultVoice key={JSON.stringify(providers.map((p) => p.id))} providers={providers} choice={getTtsChoice()} />
        </section>
      )}
    </main>
  );
}
