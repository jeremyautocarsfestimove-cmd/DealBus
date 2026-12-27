"use client";

import { useLayoutEffect } from "react";
import { CLE_MODE_APP } from "@/components/AppNav";

// Active le « mode appli » sur cet appareil (barre de menu flottante en bas).
// Un transporteur est envoyé vers son espace ; /app?quitter=1 revient au site normal.
// Au tout premier lancement, sans compte connecté, on montre l'écran de bienvenue une fois.
export function ActiverModeApp({ role, connecte = true }: { role: string | null; connecte?: boolean }) {
  useLayoutEffect(() => {
    const quitter = new URLSearchParams(window.location.search).has("quitter");
    try {
      if (quitter) localStorage.removeItem(CLE_MODE_APP);
      else localStorage.setItem(CLE_MODE_APP, "1");
    } catch { /* stockage indisponible */ }
    window.dispatchEvent(new Event("dealbus-mode-app"));
    // Un renvoi immédiat : l'animation d'ouverture attend l'écran d'arrivée (ouverture.tsx)
    const renvoyer = (vers: string) => { document.documentElement.classList.add("app-renvoi"); window.location.replace(vers); };
    if (quitter) window.location.replace("/");
    else if (role === "transporteur") renvoyer("/app/pro");
    else if (role === "admin") renvoyer("/app/admin");
    else if (!connecte) {
      try {
        if (localStorage.getItem("dealbus_bienvenue") !== "1") { localStorage.setItem("dealbus_bienvenue", "1"); renvoyer("/app/connexion"); }
      } catch { /* stockage indisponible : on reste sur l'accueil */ }
    }
  }, [role, connecte]);
  return null;
}
