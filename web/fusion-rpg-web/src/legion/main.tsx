import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppProviders } from "@/app/providers";
import { setLocale } from "@/i18n";
import { LegionStage } from "@/stages/legion/LegionStage";
import "@/theme/fonts.css";
import "@/theme/tokens.css";

/**
 * Standalone legion screen entry (`/legion.html`): opens directly, no Title/intro/
 * save gates and no AppShell — each Keepverse screen that must be reachable on its
 * own gets its own HTML entry like this, because hosting them inside the shell made
 * direct navigation into a single screen impossible.
 */
// Deterministic player-facing locale for the standalone screen (never the dev
// pseudolocale a shell boot may have stored).
setLocale("en");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <LegionStage />
    </AppProviders>
  </StrictMode>,
);
