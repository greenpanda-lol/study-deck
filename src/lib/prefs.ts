/** Per-device preferences, kept in cookies so the first render is already right. */
export const REPO_URL = "https://github.com/greenpanda-lol/study-deck";

export const THEMES = { system: "Rendszer szerint", light: "Világos", dark: "Sötét" } as const;
export type Theme = keyof typeof THEMES;
export const readTheme = (v?: string): Theme => (v === "light" || v === "dark" ? v : "system");

export const setCookie = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};
