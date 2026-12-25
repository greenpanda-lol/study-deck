import type { Metadata } from "next";
import { DefaultVoice, TtsProviderList } from "@/components/tts-settings";
import { getTtsChoice, listPublicTtsProviders } from "@/lib/tts";

export const metadata: Metadata = { title: "Felolvasás" };

export default async function TtsSettingsPage() {
  const providers = listPublicTtsProviders();
  // An API added before models were tracked here has none yet: it needs a resave to fetch them.
  const ready = providers.filter((p) => p.models.length > 0 && p.voices.length > 0);
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>Felolvasás</h1></header>
      <section className="card">
        <h2>API-k</h2>
        <p className="muted">Egy felolvasó API (például ElevenLabs) mondja fel a prezenter szövegbuborékait. Nem kötelező: enélkül is működik minden, csak hang nélkül.</p>
        {!providers.length && <p className="muted">Adj hozzá egy API-kulcsot, hogy felolvastathasd az anyagaidat.</p>}
        {providers.length > ready.length && (
          <p className="error" role="alert">Egy API-nál hiányzik a modell- vagy hanglista: nyisd meg a szerkesztését, és mentsd el újra.</p>
        )}
        <TtsProviderList providers={providers} />
      </section>
      {ready.length > 0 && (
        <section className="card">
          <h2>Melyik hang, melyik nyelven mondja?</h2>
          <DefaultVoice key={JSON.stringify(ready.map((p) => p.id))} providers={ready} choice={getTtsChoice()} />
        </section>
      )}
    </main>
  );
}
