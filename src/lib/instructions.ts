import { db } from "./db";

export type InstructionKind = "reading" | "generating";

export const INSTRUCTION_KINDS: InstructionKind[] = ["reading", "generating"];

/** Shown in the settings page and used until the student edits them. */
export const DEFAULT_INSTRUCTIONS: Record<InstructionKind, string> = {
  reading: `- A folyamatos szövegtörzset írd le: a lecke címeit, alcímeit és bekezdéseit.
- Hagyd ki: a visszakérdező kérdéseket és a feladatokat, a táblázatokat, a képaláírásokat és a képekhez tartozó rövid magyarázatokat, a keretes szemelvények apró betűs részeit, az oldalszámot és a fejlécet.
- Nem kell szó szerint pontosnak lenned. Ha egy rész alig olvasható vagy töredékes, inkább hagyd ki, mint hogy rosszul írd le. A cél összefüggő, jól olvasható szöveg, amiből tanulni lehet.
- Az évszámokat, neveket, helyszíneket és számadatokat viszont pontosan add vissza.`,
  generating: "",
};

const key = (kind: InstructionKind) => `instructions.${kind}`;

export function getInstructions(kind: InstructionKind): string {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key(kind)) as { value: string } | undefined;
  return row ? row.value : DEFAULT_INSTRUCTIONS[kind];
}

export function saveInstructions(kind: InstructionKind, text: string) {
  db()
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    .run(key(kind), text);
}

/** A block to paste into a prompt, or nothing when the student left the field empty. */
export function instructionBlock(kind: InstructionKind, heading: string): string {
  const text = getInstructions(kind).trim();
  return text ? `\n${heading}\n${text}\n` : "";
}
