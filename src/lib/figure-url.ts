type Frame = { id: string; x: number; y: number; w: number; h: number };

/** The frame is part of the address, so a moved frame is never served from the browser cache. */
export const figureUrl = (f: Frame) => `/api/figures/${f.id}/image?v=${[f.x, f.y, f.w, f.h].map((n) => n.toFixed(4)).join("-")}`;
