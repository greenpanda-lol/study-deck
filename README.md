# Study Deck

Saját gépen futó tanulóapp: tantárgyak, azokon belül témakörök, témakörönként feltöltött források.
Az AI beolvassa a tankönyvoldalakat (szöveg és kivágott ábrák), majd prezentert, prezentációt, idővonalat vagy kvízt készít belőlük, amelyet az app maga játszik le.

## Indítás

```
docker compose up -d --build
```

Ezután: `http://<a szerver címe>:3000`. Minden adat a `study-data` kötetben van (`/data`): az SQLite-adatbázis és a feltöltött fájlok.

Ha a `compose.yaml`-ban a `/data`-t egy konkrét host mappára kötöd (bind mount) a named volume helyett, azt a mappát előre tedd a konténerben futó `node` felhasználóé (uid/gid 1000) mellé írhatóvá, különben a konténer induláskor jogosultsági hibával leáll:

```
chown -R 1000:1000 <a host mappa, amit /data-ra kötsz>
```

Vagy állítsd be a `compose.yaml`-ban a `user: "<uid>:<gid>"`-t a mappa tényleges tulajdonosára.

**Nincs bejelentkezés.** Csak megbízható helyi hálózaton vagy VPN mögött futtasd, az internetre ne tedd ki. A megadott API-kulcsok titkosítás nélkül kerül az adatbázisba.

iPhone-on: Safari → Megosztás → Főképernyőhöz adás.

## AI bekötése

A Beállítások › AI modell oldalon:

- **API:** bármennyi OpenAI-kompatibilis szolgáltató felvehető (például DeepSeek), és külön választható modell a beolvasáshoz és a generáláshoz. A feltöltött oldalak a választott szolgáltatóhoz kerülnek.
- **Instrukciók:** külön szerkeszthető instrukció a képbeolvasáshoz és az anyagkészítéshez. A beolvasási instrukció mondja meg, mi kerüljön az oldalak szövegébe (például a feladatok és a táblázatok kimaradjanak); a Claude is ezt követi MCP-n keresztül.
- **Claude (MCP):** az app MCP-szervere a `/api/mcp` címen érhető el. A számítógépes Claude app és a Claude Code beállítását az oldal kimásolhatóan mutatja.

## Prezenter

A prezenterben egy öltönyös alak mondja el az anyagot: szövegbuborékban beszél, váltogatja a kéztartását, és egy mutatóval rámutat arra, amiről éppen szó van — a diák szövegére, egy listapontra, vagy az ábra megfelelő részére.

A feje annak a logója, aki az anyagot készítette. A logókat a **Beállítások → Megjelenítés** oldalon lehet feltölteni, vagy kézzel bemásolni PNG-ként a `data/avatars` mappába: a fájl neve a készítő nevének csupa kisbetűs, ékezet és szóköz nélküli alakja (`claude.png`, `deepseek.png`). Logó nélkül egy beépített fej jelenik meg. Ugyanitt állítható be az is, hogy mindig ugyanaz a logó legyen, vagy ne legyen alak, csak a buborék.

Gépen, ahol van hozzá hely, az alak nagyban áll a dia bal oldalán, a buborék mellette jobbra; telefonon a feje és a válla fér el a buborék mellett.

A diák ugyanúgy épülnek fel prezentációnál és prezenternél: egy-egy ötlet blokkokból (bekezdés, lista, ábra, kiemelt szám, táblázat, idézet), amiket az AI választ meg és rendez el. Az egymás után álló kiemelt számok (évszám, mennyiség) egy sorban, kártyaként jelennek meg.

## Idővonal

Az események nagy, évszám-szerű dátumokként sorakoznak egy fénylő vízszintes sávon, úgy, hogy önmagában a dátumsor is végigolvasható kattintás nélkül. Egy dátumra kattintva (vagy a nyilakkal lapozva) nyílik ki a hozzá tartozó magyarázat, és ha az esemény okozott valamit, az is megjelenik, hogy mi következik belőle. Átlendülve a sávon a kurzor alatti dátumok dinamikusan kiemelkednek.

## Kvíz

Feleletválasztós kérdések, egyszerre egy. Generáláskor megadható a kérdések száma és a nehézség. Claude-dal (MCP-n keresztül) kérve ezeket a Claude kérdezi meg a diáktól, mielőtt elkészíti.

## PowerPoint

Claude-dal (MCP-n keresztül) kérve egy igazi, letölthető `.pptx` fájlt is el lehet készíttetni, úgy, ahogy Claude amúgy is szokott. Ez nem helyettesíti a prezentert vagy a prezentációt — azok továbbra is az appban játszódnak le —, csak egy extra, levetíthető másolat.

## Felolvasás

Nem kötelező: enélkül is működik minden, csak hang nélkül.

A **Beállítások → Felolvasás** oldalon vehető fel egy felolvasó API (bármelyik ElevenLabs-szerű REST API, kulccsal), és választható ki, melyik hangja mondja a szöveget. A generáláskor bepipálható, hogy az adott anyaghoz készüljön-e felolvasás is; egy már elkészült anyagnál a lejátszó tetején lévő gombbal utólag is kérhető. A felolvasás a háttérben készül lépésenként, a lejátszó addig lekérdezi az állapotát. Egy anyaghoz több felolvasás is készülhet egymás után: egyik sem írja felül a másikat, a "⋯" menüben mindegyik külön megmarad és bármelyik újra elindítható.

Lejátszáskor minden lépés buborékjában megjelenik egy lejátszás/szünet gomb és egy kis alávonás, ami a hanggal szinkronban tölt ki.

## Fejlesztés

Node 24 vagy újabb kell.

```
npm install
npm run dev
```

## Felépítés

- `src/app` – oldalak és az `/api` végpontok
- `src/components` – a felület elemei (`shell.tsx`: felső sáv és oldalsáv, `workspace.tsx`: a témakör oldala, `page-editor.tsx`: a beolvasás ellenőrzése, `player.tsx`: a lejátszó)
- `src/lib/db.ts` – adatbázisséma, migrációk, lekérdezések (a témakör neve a kódban `project`)
- `src/lib/providers.ts`, `src/lib/llm.ts` – API-k és modellhívás
- `src/lib/pages.ts` – oldalképek, beolvasás, ábrakivágás
- `src/lib/materials.ts` – az anyagok sémája, ellenőrzése és generálása
- `src/lib/mcp.ts` – a Claude által használt MCP-eszközök
- `src/lib/subject-style.ts` – a választható ikonok és színek

## Döntések

- Egy konténer: a felület, az API és az MCP-szerver ugyanabban a Next.js alkalmazásban fut.
- A generált anyag meghatározott sémájú JSON, amelyet az app jelenít meg. Fájlexport erre épülhet később.
- Az ábrákat az app az eredeti oldalból vágja ki, ezért a keret utólagos igazítása mindenhol érvényesül.

## Licenc

[MIT](LICENSE)
