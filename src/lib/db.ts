import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ColorKey, IconKey } from "./subject-style";

export const DATA_DIR = path.resolve(
  /* turbopackIgnore: true */ process.env.DATA_DIR ?? "data",
);
export const FILES_DIR = path.join(DATA_DIR, "files");

// Append only: each entry upgrades the database by one version.
const MIGRATIONS = [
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
    conn.exec(`BEGIN; ${MIGRATIONS[v]} PRAGMA user_version = ${v + 1}; COMMIT;`);
  }
  store.__studyDbVersion = MIGRATIONS.length;
  return (store.__studyDb = conn);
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

export const listSources = (projectId: string) =>
  rows<Source>(
    db()
      .prepare("SELECT * FROM sources WHERE project_id = ? ORDER BY created_at, rowid")
      .all(projectId),
  );

export const getSource = (id: string) =>
  row<Source>(db().prepare("SELECT * FROM sources WHERE id = ?").get(id));
