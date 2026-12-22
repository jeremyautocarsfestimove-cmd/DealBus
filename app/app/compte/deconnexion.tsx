"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Déconnexion depuis l'écran Compte de l'appli
export function Deconnexion() {
  const [busy, setBusy] = useState(false);
  async function sortir() {
    setBusy(true);
    try { await fetch("/api/push/appareil", { method: "DELETE" }); } catch { /* hors ligne */ }
    try { await createClient().auth.signOut(); } catch { /* on vide quand même le cache local */ }
    try { localStorage.removeItem("dealbus_nav"); localStorage.removeItem("dealbus_verrou"); } catch { /* stockage indisponible */ }
    window.location.replace("/app");
  }
  return (
    <button type="button" className="btn clair" disabled={busy} onClick={sortir}>
      {busy ? "Déconnexion…" : "Se déconnecter"}
    </button>
  );
}
