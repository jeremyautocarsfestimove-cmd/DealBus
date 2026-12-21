"use client";

import { useLayoutEffect } from "react";
import { CLE_MODE_APP } from "@/components/AppNav";

// Active le « mode appli » sur cet appareil (barre de menu flottante en bas).
// Un transporteur est envoyé vers son espace ; /app?quitter=1 revient au site normal.
export function ActiverModeApp({ role }: { role: string | null }) {
  useLayoutEffect(() => {
    const quitter = new URLSearchParams(window.location.search).has("quitter");
    try {
      if (quitter) localStorage.removeItem(CLE_MODE_APP);
      else localStorage.setItem(CLE_MODE_APP, "1");
    } catch { /* stockage indisponible */ }
    window.dispatchEvent(new Event("dealbus-mode-app"));
    if (quitter) window.location.replace("/");
    else if (role === "transporteur") window.location.replace("/app/pro");
    else if (role === "admin") window.location.replace("/admin");
  }, [role]);
  return null;
}
