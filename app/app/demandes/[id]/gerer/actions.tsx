"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Clore une demande qui n'a reçu aucune offre, en deux temps
export function Clore({ demandeId }: { demandeId: string }) {
  const router = useRouter();
  const [confirme, setConfirme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function clore() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/demandes/modifier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "clore", demande_id: demandeId }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(false); setErreur(j.error ?? "La demande n'a pas pu être close."); return; }
    router.push("/app/demandes"); router.refresh();
  }
  if (!confirme) return <button type="button" className="btn clair" onClick={() => setConfirme(true)}>Clore ma demande</button>;
  return (
    <>
      <p className="s">La demande ne sera plus proposée aux transporteurs. Vous pourrez en déposer une nouvelle.</p>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => setConfirme(false)}>Garder</button>
        <button type="button" className="btn danger" disabled={busy} onClick={clore}>{busy ? "Clôture…" : "Clore"}</button>
      </div>
    </>
  );
}

// Avis du client après le voyage
export function Avis({ missionId, clientId, transporteurId, retour }: { missionId: string; clientId: string; transporteurId: string; retour: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function envoyer() {
    if (!note) { setErreur("Choisissez une note."); return; }
    setBusy(true); setErreur(null);
    const { data: cree, error } = await supabase.from("avis").insert({ mission_id: missionId, client_id: clientId, transporteur_id: transporteurId, note, commentaire: commentaire.trim() || null }).select("id").maybeSingle();
    if (error) { setBusy(false); setErreur(error.message); return; }
    if (cree?.id) fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "avis", id: cree.id }) }).catch(() => {});
    router.push(retour); router.refresh();
  }
  return (
    <>
      <main className="corps">
        <h1 className="q">Comment s&apos;est passé votre trajet ?</h1>
        <div className="etoiles" role="radiogroup" aria-label="Note sur 5">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={note === n} aria-label={`${n} sur 5`} className={n <= note ? "on" : ""} onClick={() => setNote(n)}>★</button>)}
        </div>
        <label className="zone"><small>Votre commentaire (facultatif)</small>
          <textarea rows={4} placeholder="Ponctualité, confort, conducteur…" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer mon avis"}</button></div>
    </>
  );
}
