"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { setCookie, type Theme, THEMES } from "@/lib/prefs";

export function ThemePicker({ theme }: { theme: Theme }) {
  const router = useRouter();
  const [value, setValue] = useState(theme);
  return (
    <fieldset>
      <legend>Téma</legend>
      <div className="segments">
        {(Object.keys(THEMES) as Theme[]).map((t) => (
          <label key={t}>
            <input type="radio" name="theme" checked={value === t} onChange={() => { setValue(t); setCookie("theme", t); router.refresh(); }} />
            {THEMES[t]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
