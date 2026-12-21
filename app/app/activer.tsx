"use client";

import { useEffect } from "react";
import { CLE_MODE_APP } from "@/components/AppNav";

export function ActiverModeApp() {
  useEffect(() => {
    const quitter = new URLSearchParams(window.location.search).has("quitter");
    let role: string | null = null;
    try {
      if (quitter) localStorage.removeItem(CLE_MODE_APP);
      else localStorage.setItem(CLE_MODE_APP, "1");
      role = JSON.parse(localStorage.getItem("dealbus_nav") ?? "null")?.r ?? null;
    } catch { /* stockage indisponible : on redirige quand même */ }
    // Rechargement complet pour que la barre de menu prenne le nouveau mode en compte
    window.location.replace(role === "transporteur" ? "/pro" : "/");
  }, []);

  return (
    <main className="min-h-[60vh] grid place-items-center px-6 text-center">
      <p className="text-blanc-dim">Ouverture de DealBus…</p>
    </main>
  );
}
