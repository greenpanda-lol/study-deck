import { mkdirSync, readdirSync, statSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ApiError } from "./api";
import { DATA_DIR, db } from "./db";

/** Heads for the presenter. Drop a PNG in here by hand and it shows up too. */
export const AVATARS_DIR = path.join(DATA_DIR, "avatars");

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 40);

export type Avatar = { slug: string; src: string };

export function listAvatars(): Avatar[] {
  mkdirSync(AVATARS_DIR, { recursive: true });
  return readdirSync(AVATARS_DIR)
    .filter((f) => f.endsWith(".png"))
    .map((f) => f.slice(0, -4))
    .filter((slug) => slug && slug === slugify(slug))
    .sort()
    .map((slug) => ({ slug, src: avatarUrl(slug) }));
}

export const avatarPath = (slug: string) => {
  if (!slug || slug !== slugify(slug)) throw new ApiError(400, "Hibás logónév.");
  return path.join(AVATARS_DIR, `${slug}.png`);
};

/** The time stands in the address, so a replaced logo is never served from the cache. */
function avatarUrl(slug: string) {
  const at = statSync(path.join(AVATARS_DIR, `${slug}.png`), { throwIfNoEntry: false })?.mtimeMs ?? 0;
  return `/api/avatars/${slug}?v=${Math.round(at)}`;
}

/** Any image becomes a small square PNG, so the player can trust what it loads. */
export async function saveAvatar(slug: string, bytes: Buffer) {
  const file = avatarPath(slug);
  mkdirSync(AVATARS_DIR, { recursive: true });
  const png = await sharp(bytes, { limitInputPixels: 50e6 })
    .resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
    .catch(() => null);
  if (!png) throw new ApiError(415, "Ezt a képet nem sikerült beolvasni.");
  await writeFile(file, png);
}

export const removeAvatar = (slug: string) => rm(avatarPath(slug), { force: true });

/** "auto" follows the material's maker, "none" hides the figure, anything else is one logo. */
export type Head = "auto" | "none" | (string & {});

export function getHead(): Head {
  const row = db().prepare("SELECT value FROM settings WHERE key = 'presenter.head'").get() as { value: string } | undefined;
  return row?.value || "auto";
}

export function setHead(head: Head) {
  if (head !== "auto" && head !== "none" && !listAvatars().some((a) => a.slug === head)) throw new ApiError(400, "Nincs ilyen logó.");
  db().prepare("INSERT INTO settings (key, value) VALUES ('presenter.head', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(head);
}

/**
 * Which head a material gets. On "auto" the longest logo name contained in the
 * maker's name wins, so "deepseek" matches a material made by "deepseek-flash".
 */
export function headFor(origin: string): string | null {
  const head = getHead();
  if (head === "none") return null;
  const all = listAvatars();
  if (head !== "auto") return all.find((a) => a.slug === head)?.src ?? null;
  const key = slugify(origin);
  const hit = all.filter((a) => key.includes(a.slug)).sort((a, b) => b.slug.length - a.slug.length)[0];
  return hit?.src ?? null;
}
