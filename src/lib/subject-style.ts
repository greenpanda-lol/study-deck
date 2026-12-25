export const COLORS = {
  piros: { label: "Piros", hex: "#c2402f" },
  narancs: { label: "Narancs", hex: "#d8702a" },
  sarga: { label: "Sárga", hex: "#dba21f" },
  oliva: { label: "Oliva", hex: "#7b9638" },
  zold: { label: "Zöld", hex: "#2d8458" },
  turkiz: { label: "Türkiz", hex: "#1d868e" },
  kek: { label: "Kék", hex: "#2e6cc0" },
  indigo: { label: "Indigó", hex: "#4a4eb5" },
  lila: { label: "Lila", hex: "#8748ab" },
  rozsa: { label: "Rózsa", hex: "#c4487e" },
} as const;

export const ICONS = {
  oszlop: "Történelem",
  korzo: "Matematika",
  level: "Biológia",
  lombik: "Kémia",
  atom: "Fizika",
  foldgomb: "Földrajz",
  konyv: "Irodalom",
  beszed: "Nyelvek",
  kod: "Informatika",
  paletta: "Művészet",
} as const;

export type ColorKey = keyof typeof COLORS;
export type IconKey = keyof typeof ICONS;

export const isColor = (v: unknown): v is ColorKey =>
  typeof v === "string" && Object.hasOwn(COLORS, v);
export const isIcon = (v: unknown): v is IconKey =>
  typeof v === "string" && Object.hasOwn(ICONS, v);
