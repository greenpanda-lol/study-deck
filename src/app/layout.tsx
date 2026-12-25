import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { listAllProjects, listSubjects } from "@/lib/db";
import { readTheme } from "@/lib/prefs";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource-variable/onest/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Study Deck", template: "%s – Study Deck" },
  description: "Tantárgyak, források és interaktív tananyagok egy helyen.",
  appleWebApp: { capable: true, title: "Study Deck", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false },
};

const LIGHT = "#ffffff";
const DARK = "#1b1f27";

export async function generateViewport(): Promise<Viewport> {
  const theme = readTheme((await cookies()).get("theme")?.value);
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor:
      theme === "system"
        ? [
            { media: "(prefers-color-scheme: light)", color: LIGHT },
            { media: "(prefers-color-scheme: dark)", color: DARK },
          ]
        : theme === "dark" ? DARK : LIGHT,
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  return (
    <html lang="hu" data-theme={readTheme(jar.get("theme")?.value)}>
      <body>
        <Shell subjects={listSubjects()} topics={listAllProjects()} initialCollapsed={jar.get("sidebar")?.value === "closed"}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
