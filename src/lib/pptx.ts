import { mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "./db";

const PPTX_DIR = path.join(DATA_DIR, "pptx");
const pptxPath = (materialId: string) => path.join(PPTX_DIR, `${materialId}.pptx`);

export function savePptxFile(materialId: string, bytes: Buffer) {
  mkdirSync(PPTX_DIR, { recursive: true });
  writeFileSync(pptxPath(materialId), bytes);
}

export const readPptx = (materialId: string) => readFile(pptxPath(materialId)).catch(() => null);
