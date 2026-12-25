# Study Deck

Saját gépen futó tanulóapp: tantárgyak, azokon belül témakörök, témakörönként feltöltött források.
A tervezett következő lépés az interaktív tananyagok (prezenter, prezentáció, idővonal, kvíz) generálása.

## Indítás

```
docker compose up -d --build
```

Ezután: `http://<a szerver címe>:3000`. Minden adat a `study-data` kötetben van (`/data`): az SQLite-adatbázis és a feltöltött fájlok.

**Nincs bejelentkezés.** Csak megbízható helyi hálózaton vagy VPN mögött futtasd, az internetre ne tedd ki. A megadott API-kulcs titkosítás nélkül kerül az adatbázisba.

iPhone-on: Safari → Megosztás → Főképernyőhöz adás.

## Fejlesztés

Node 24 vagy újabb kell.

```
npm install
npm run dev
```

## Felépítés

- `src/app` – oldalak és az `/api` végpontok
- `src/components` – a felület elemei (`shell.tsx`: felső sáv és oldalsáv, `workspace.tsx`: a témakör oldala)
- `src/lib/db.ts` – adatbázisséma, migrációk, lekérdezések (a témakör neve a kódban `project`)
- `src/lib/subject-style.ts` – a választható ikonok és színek

## Döntések

- Egy konténer: a felület, az API és később az MCP-szerver ugyanabban a Next.js alkalmazásban fut.
- A generált anyag típusonként meghatározott JSON lesz, amelyet az app jelenít meg. Fájlexport erre épülhet később.
- Az AI-szolgáltató cserélhető. Terv: DeepSeek a képek beolvasására, Claude MCP-n keresztül az igényesebb anyagokra.

## Licenc

[MIT](LICENSE)
