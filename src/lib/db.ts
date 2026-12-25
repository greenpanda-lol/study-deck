import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ColorKey, IconKey } from "./subject-style";

export const DATA_DIR = path.resolve(
  /* turbopackIgnore: true */ process.env.DATA_DIR ?? "data",
);
export const FILES_DIR = path.join(DATA_DIR, "files");
const AUDIO_DIR = path.join(DATA_DIR, "audio");

// Append only: each entry upgrades the database by one version.
const MIGRATIONS: (string | ((conn: DatabaseSync) => void))[] = [
  `CREATE TABLE subjects (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     icon TEXT NOT NULL,
     color TEXT NOT NULL,
     created_at INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE projects (
     id TEXT PRIMARY KEY,
     subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     created_at INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX projects_subject ON projects(subject_id);
   CREATE TABLE sources (
     id TEXT PRIMARY KEY,
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     mime TEXT NOT NULL,
     size INTEGER NOT NULL,
     file TEXT NOT NULL,
     created_at INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX sources_project ON sources(project_id);`,
  `ALTER TABLE subjects ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
   UPDATE subjects SET position = rowid;
   CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;`,
  // The single AI setting of version 2 becomes the first provider.
  `CREATE TABLE providers (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     base_url TEXT NOT NULL,
     api_key TEXT NOT NULL,
     models TEXT NOT NULL,
     created_at INTEGER NOT NULL
   ) STRICT;
   INSERT INTO providers
     SELECT 'first', CASE WHEN value LIKE '%api.deepseek.com%' THEN 'DeepSeek' ELSE 'API' END,
            json_extract(value, '$.baseUrl'), json_extract(value, '$.apiKey'),
            json_array(json_object('id', json_extract(value, '$.model'), 'vision', NULL)), 0
     FROM settings WHERE key = 'ai';
   INSERT INTO settings
     SELECT r.column1, json_object('providerId', 'first', 'model', json_extract(value, '$.model'))
     FROM settings, (VALUES ('reader'), ('generator')) r WHERE key = 'ai';
   DELETE FROM settings WHERE key = 'ai';
   CREATE TABLE pages (
     id TEXT PRIMARY KEY,
     source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
     number INTEGER NOT NULL,
     file TEXT NOT NULL,
     width INTEGER NOT NULL,
     height INTEGER NOT NULL,
     text TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL DEFAULT 'new',
     error TEXT NOT NULL DEFAULT '',
     model TEXT NOT NULL DEFAULT ''
   ) STRICT;
   CREATE INDEX pages_source ON pages(source_id);
   CREATE TABLE figures (
     id TEXT PRIMARY KEY,
     page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
     x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL,
     caption TEXT NOT NULL,
     description TEXT NOT NULL,
     labels TEXT NOT NULL
   ) STRICT;
   CREATE INDEX figures_page ON figures(page_id);
   CREATE TABLE materials (
     id TEXT PRIMARY KEY,
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
     type TEXT NOT NULL,
     title TEXT NOT NULL,
     status TEXT NOT NULL,
     error TEXT NOT NULL DEFAULT '',
     data TEXT NOT NULL DEFAULT '{}',
     origin TEXT NOT NULL,
     created_at INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX materials_project ON materials(project_id);`,
  `CREATE TABLE tts_providers (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     base_url TEXT NOT NULL,
     api_key TEXT NOT NULL,
     voices TEXT NOT NULL,
     created_at INTEGER NOT NULL
   ) STRICT;
   ALTER TABLE materials ADD COLUMN audio_status TEXT NOT NULL DEFAULT '';
   ALTER TABLE materials ADD COLUMN audio_error TEXT NOT NULL DEFAULT '';`,
  `ALTER TABLE tts_providers ADD COLUMN models TEXT NOT NULL DEFAULT '[]';`,
  // A material can now have several saved readings instead of at most one, so a new one never
  // erases an older one. Existing finished audio becomes that material's first reading.
  (conn: DatabaseSync) => {
    conn.exec(`CREATE TABLE readings (
                 id TEXT PRIMARY KEY,
                 material_id TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
                 status TEXT NOT NULL,
                 error TEXT NOT NULL DEFAULT '',
                 created_at INTEGER NOT NULL
               ) STRICT;
               CREATE INDEX readings_material ON readings(material_id);`);
    const done = conn.prepare("SELECT id FROM materials WHERE audio_status = 'done'").all() as { id: string }[];
    for (const { id: materialId } of done) {
      const readingId = randomUUID();
      const dir = path.join(AUDIO_DIR, materialId);
      if (existsSync(dir)) {
        const tmp = `${dir}__migrating`;
        renameSync(dir, tmp);
        mkdirSync(dir, { recursive: true });
        renameSync(tmp, path.join(dir, readingId));
      }
      conn.prepare("INSERT INTO readings (id, material_id, status, created_at) VALUES (?, ?, 'done', ?)").run(readingId, materialId, Date.now());
    }
    conn.exec("ALTER TABLE materials DROP COLUMN audio_status; ALTER TABLE materials DROP COLUMN audio_error;");
  },
];

// Kept on globalThis so dev-mode reloads reuse one connection, until a migration is added.
const store = globalThis as unknown as { __studyDb?: DatabaseSync; __studyDbVersion?: number };

export function db(): DatabaseSync {
  if (store.__studyDb && store.__studyDbVersion === MIGRATIONS.length) return store.__studyDb;
  mkdirSync(FILES_DIR, { recursive: true });
  const conn = new DatabaseSync(path.join(DATA_DIR, "study.db"));
  conn.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  const { user_version } = conn.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    const step = MIGRATIONS[v];
    conn.exec("BEGIN");
    try {
      if (typeof step === "string") conn.exec(step);
      else step(conn);
      conn.exec(`PRAGMA user_version = ${v + 1}`);
      conn.exec("COMMIT");
    } catch (e) {
      conn.exec("ROLLBACK");
      throw e;
    }
  }
  // Background work does not survive a restart, so nothing may stay "in progress".
  conn.exec(`UPDATE pages SET status = 'error', error = 'A szerver közben újraindult.' WHERE status = 'reading';
             UPDATE materials SET status = 'error', error = 'A szerver közben újraindult.' WHERE status = 'generating';
             UPDATE readings SET status = 'error', error = 'A szerver közben újraindult.' WHERE status = 'generating';`);
  store.__studyDbVersion = MIGRATIONS.length;
  return (store.__studyDb = conn);
}

export function tx(work: () => void) {
  db().exec("BEGIN IMMEDIATE");
  try {
    work();
    db().exec("COMMIT");
  } catch (e) {
    db().exec("ROLLBACK");
    throw e;
  }
}

export type Subject = { id: string; name: string; icon: IconKey; color: ColorKey };
export type Project = { id: string; subject_id: string; name: string; created_at: number };
export type Source = {
  id: string;
  project_id: string;
  name: string;
  mime: string;
  size: number;
  file: string;
  created_at: number;
};

export type Page = {
  id: string;
  source_id: string;
  number: number;
  file: string;
  width: number;
  height: number;
  text: string;
  status: "new" | "reading" | "done" | "error";
  error: string;
  model: string;
};
/** Position and labels are fractions (0-1) of the whole page. */
export type Figure = {
  id: string;
  page_id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  caption: string;
  description: string;
  labels: { text: string; x: number; y: number }[];
};
export type MaterialType = "prezenter" | "prezentacio" | "idovonal" | "kviz" | "pptx";
export type Material = {
  id: string;
  project_id: string;
  type: MaterialType;
  title: string;
  status: "generating" | "done" | "error";
  error: string;
  data: string;
  origin: string;
  created_at: number;
};
/** One recording of a material's steps; a material may have several, side by side. */
export type Reading = { id: string; material_id: string; status: "generating" | "done" | "error"; error: string; created_at: number };

// node:sqlite rows have a null prototype, which React cannot pass to client components.
const rows = <T>(r: unknown[]) => r.map((x) => ({ ...(x as object) }) as T);
const row = <T>(r: unknown) => (r ? ({ ...(r as object) } as T) : undefined);

export const listSubjects = () =>
  rows<Subject & { project_count: number }>(
    db()
      .prepare(
        `SELECT s.id, s.name, s.icon, s.color,
                (SELECT count(*) FROM projects p WHERE p.subject_id = s.id) AS project_count
         FROM subjects s ORDER BY s.position, s.rowid`,
      )
      .all(),
  );

export const getSubject = (id: string) =>
  row<Subject>(db().prepare("SELECT id, name, icon, color FROM subjects WHERE id = ?").get(id));

export const listProjects = (subjectId: string) =>
  rows<Project & { source_count: number }>(
    db()
      .prepare(
        `SELECT p.*, (SELECT count(*) FROM sources s WHERE s.project_id = p.id) AS source_count
         FROM projects p WHERE p.subject_id = ? ORDER BY p.created_at DESC, p.rowid DESC`,
      )
      .all(subjectId),
  );

export const listAllProjects = () =>
  rows<Pick<Project, "id" | "subject_id" | "name">>(
    db().prepare("SELECT id, subject_id, name FROM projects ORDER BY created_at DESC, rowid DESC").all(),
  );

export const getProject = (id: string) =>
  row<Project>(db().prepare("SELECT * FROM projects WHERE id = ?").get(id));

export type SourceSummary = Source & { pages: number; done: number; reading: number; failed: number; figures: number };

export const listSources = (projectId: string) =>
  rows<SourceSummary>(
    db()
      .prepare(
        `SELECT s.*, count(p.id) AS pages,
                coalesce(sum(p.status = 'done'), 0) AS done,
                coalesce(sum(p.status = 'reading'), 0) AS reading,
                coalesce(sum(p.status = 'error'), 0) AS failed,
                (SELECT count(*) FROM figures f JOIN pages q ON q.id = f.page_id WHERE q.source_id = s.id) AS figures
         FROM sources s LEFT JOIN pages p ON p.source_id = s.id
         WHERE s.project_id = ? GROUP BY s.id ORDER BY s.created_at, s.rowid`,
      )
      .all(projectId),
  );

export const listPages = (sourceId: string) =>
  rows<Page>(db().prepare("SELECT * FROM pages WHERE source_id = ? ORDER BY number").all(sourceId));

export const getPage = (id: string) => row<Page>(db().prepare("SELECT * FROM pages WHERE id = ?").get(id));

const toFigure = (f: Figure) => ({ ...f, labels: JSON.parse(f.labels as unknown as string) }) as Figure;

export const listFigures = (pageIds: string[]) =>
  rows<Figure>(
    db().prepare("SELECT * FROM figures WHERE page_id IN (SELECT value FROM json_each(?)) ORDER BY y, x").all(JSON.stringify(pageIds)),
  ).map(toFigure);

export const getFigure = (id: string) => {
  const f = row<Figure>(db().prepare("SELECT * FROM figures WHERE id = ?").get(id));
  return f && toFigure(f);
};

export const listMaterials = (projectId: string) =>
  rows<Omit<Material, "data"> & { has_reading: 0 | 1 }>(
    db()
      .prepare(
        `SELECT m.id, m.project_id, m.type, m.title, m.status, m.error, m.origin, m.created_at,
                EXISTS (SELECT 1 FROM readings r WHERE r.material_id = m.id AND r.status = 'done') AS has_reading
         FROM materials m WHERE m.project_id = ? ORDER BY m.created_at DESC, m.rowid DESC`,
      )
      .all(projectId),
  );

export const getMaterial = (id: string) => row<Material>(db().prepare("SELECT * FROM materials WHERE id = ?").get(id));

/** Oldest first, so they list in the order they were made. */
export const listReadings = (materialId: string) =>
  rows<Reading>(db().prepare("SELECT * FROM readings WHERE material_id = ? ORDER BY created_at, rowid").all(materialId));

export const getReading = (id: string) => row<Reading>(db().prepare("SELECT * FROM readings WHERE id = ?").get(id));

/** Every stored file under a subject, project or source; collect them before deleting its row. */
export const filesUnder = (table: "subject" | "project" | "source", id: string) =>
  (
    db()
      .prepare(
        `WITH s AS (SELECT s.id, s.file FROM sources s JOIN projects p ON p.id = s.project_id
                    WHERE ${{ subject: "p.subject_id", project: "p.id", source: "s.id" }[table]} = ?)
         SELECT file FROM s UNION ALL SELECT file FROM pages WHERE source_id IN (SELECT id FROM s)`,
      )
      .all(id) as { file: string }[]
  ).map((r) => r.file);

export const getSource = (id: string) =>
  row<Source>(db().prepare("SELECT * FROM sources WHERE id = ?").get(id));
