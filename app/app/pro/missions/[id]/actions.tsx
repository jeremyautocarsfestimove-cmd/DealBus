"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Déclarer la mission terminée, en deux temps pour éviter un appui par erreur.
export function TerminerMission({ id, commission }: { id: string; commission: boolean }) {
  const router = useRouter();
  const supabase = createClient();
  const [confirme, setConfirme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function terminer() {
    setBusy(true); setErreur(null);
    const { error } = await supabase.from("missions").update({ statut: "terminee_declaree", terminee_declaree_at: new Date().toISOString() }).eq("id", id);
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    router.refresh();
  }

  if (!confirme) return <button type="button" className="btn" onClick={() => setConfirme(true)}>Déclarer la mission terminée</button>;
  return (
    <>
      <p className="s c">Le transport a bien eu lieu ? Le client pourra laisser un avis{commission ? ", et la commission sera facturée" : ""}.</p>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button type="button" className="btn" disabled={busy} onClick={terminer}>{busy ? "Enregistrement…" : "Oui, mission terminée"}</button>
      <button type="button" className="btn clair" disabled={busy} onClick={() => setConfirme(false)}>Pas encore</button>
    </>
  );
}
