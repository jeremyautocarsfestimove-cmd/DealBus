"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Déconnexion depuis l'écran Compte de l'appli
export function Deconnexion() {
  const [busy, setBusy] = useState(false);
  async function sortir() {
    setBusy(true);
    try { await createClient().auth.signOut(); } catch { /* on vide quand même le cache local */ }
    try { localStorage.removeItem("dealbus_nav"); } catch { /* stockage indisponible */ }
    window.location.replace("/app");
  }
  return (
    <button type="button" className="appli-btn clair w-full disabled:opacity-50" disabled={busy} onClick={sortir}>
      {busy ? "Déconnexion…" : "Se déconnecter"}
    </button>
  );
}
