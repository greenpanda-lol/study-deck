import type { Metadata } from "next";
import { headers } from "next/headers";
import { CopyBox, DefaultModels, ProviderList } from "@/components/providers";
import { getChoice, listPublicProviders } from "@/lib/providers";

export const metadata: Metadata = { title: "AI modell" };

const PROJECT_INSTRUCTIONS = `Ebben a projektben a Study Deck appommal dolgozol, a study-deck MCP-eszközökkel.
- Ha anyagot kérek, keresd meg a témakört (list_topics), olvasd be (get_topic), és készítsd el az anyagot (create_material). A végén add meg a linket.
- Csak a forrásaimból dolgozz. Az évszámokat, neveket, képleteket és az ábrák feliratait ellenőrizd az eredeti oldalon (view_page). Ha hibás a beolvasás, javítsd (save_page_reading).
- Ha nem mondom meg a típust, prezentert készíts.
- Magyarul, érthetően, tanuláshoz írj.`;

export default async function AiSettingsPage() {
  const providers = listPublicProviders();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const url = `${h.get("x-forwarded-proto") ?? "http"}://${host}/api/mcp`;
  const config = JSON.stringify({ mcpServers: { "study-deck": { command: "npx", args: ["-y", "mcp-remote", url, "--allow-http"] } } }, null, 2);
  return (
    <main className="page page-narrow">
      <header className="page-head"><h1>AI modell</h1></header>
      <section className="card">
        <h2>API-k</h2>
        {!providers.length && <p className="muted">Adj hozzá legalább egyet, hogy az app be tudja olvasni a képeidet, és anyagot tudjon készíteni belőlük.</p>}
        <ProviderList providers={providers} />
      </section>
      {providers.length > 0 && (
        <section className="card">
          <h2>Melyik modell mit csináljon?</h2>
          <DefaultModels key={JSON.stringify(providers.map((p) => p.id))} providers={providers} reader={getChoice("reader")} generator={getChoice("generator")} />
        </section>
      )}
      <section className="card">
        <h2>Claude (MCP)</h2>
        <p className="muted">Így a Claude a saját előfizetéseddel dolgozik: látja a forrásaidat, és az elkészült anyagot ide menti. A számítógépes Claude appban működik, telefonon és a claude.ai oldalon nem, mert azok nem érik el a helyi hálózatodat.</p>
        <ol className="steps">
          <li>
            <p>A gépeden legyen Node.js. A Claude appban nyisd meg a Settings › Developer › Edit Config fájlt, és illeszd be ezt. Ha már van benne más, csak a „study-deck” részt add hozzá.</p>
            <CopyBox label="Beállítás" text={config} />
          </li>
          <li><p>Zárd be teljesen a Claude appot, és indítsd újra.</p></li>
          <li>
            <p>Hozz létre egy külön projektet a Claude-ban, és ezt másold az utasításai közé.</p>
            <CopyBox label="A projekt utasításai" text={PROJECT_INSTRUCTIONS} />
          </li>
          <li><p>A projektben írd ezt: „Csinálj prezentert az I. világháború témakörből.”</p></li>
        </ol>
        <CopyBox label="Claude Code-hoz elég ez a parancs" text={`claude mcp add --transport http study-deck ${url}`} />
      </section>
    </main>
  );
}
