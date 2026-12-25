import { rm } from "node:fs/promises";
import path from "node:path";
import { FILES_DIR } from "./db";

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export const filePath = (file: string) => path.join(FILES_DIR, file);

export const removeFiles = (files: string[]) =>
  Promise.all(files.map((f) => rm(filePath(f), { force: true })));

/** Decides the type from the content, so a renamed file cannot be served as something else. */
export function detectType(b: Buffer): { mime: string; ext: string } | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { mime: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { mime: "image/png", ext: "png" };
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP")
    return { mime: "image/webp", ext: "webp" };
  if (b.toString("latin1", 0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  return null;
}
