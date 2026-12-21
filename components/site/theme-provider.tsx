"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/** Light or dark, chosen by the visitor (never follows the OS). First visit: light (identity v2.0: mostly paper). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      themes={["light", "dark"]}
      defaultTheme="light"
      enableSystem={false}
      enableColorScheme
      disableTransitionOnChange
      // A new key starts every visitor on light again (choices saved under earlier keys do not carry over).
      storageKey="radix-theme-v3"
    >
      {children}
    </NextThemesProvider>
  );
}
