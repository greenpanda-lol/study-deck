import type { CSSProperties } from "react";
import { COLORS, type ColorKey, type IconKey } from "@/lib/subject-style";
import { SubjectIcon } from "./icons";

export const cover = (color: ColorKey) => ({ "--cover": COLORS[color].hex }) as CSSProperties;

export function Notebook({ name, icon, color, note }: { name: string; icon: IconKey; color: ColorKey; note?: string }) {
  return (
    <span className="notebook" style={cover(color)}>
      <span className="notebook-label">
        <span className="notebook-name">{name}</span>
        {note && <span className="notebook-note">{note}</span>}
      </span>
      <SubjectIcon name={icon} />
    </span>
  );
}
