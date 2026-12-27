"use client";

import { useLayoutEffect } from "react";
import { CLE_MODE_APP } from "@/components/AppNav";

// Tout écran sous /app est un écran de l'appli : le mode appli est posé sur l'appareil dès l'arrivée,
// même en entrant par un lien direct. /app?quitter=1 le retire (voir activer.tsx).
export function PoserModeApp() {
  useLayoutEffect(() => {
    if (new URLSearchParams(window.location.search).has("quitter")) return;
    try { if (localStorage.getItem(CLE_MODE_APP) === "1") return; localStorage.setItem(CLE_MODE_APP, "1"); } catch { return; }
    window.dispatchEvent(new Event("dealbus-mode-app"));
  }, []);
  return null;
}
