"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Demande d'annulation motivée d'une mission ou d'une demande qui a reçu des offres. DealBus valide ou refuse.
export function FormAnnulation({ cible, id, role, retour }: { cible: "mission" | "demande"; id: string; role: "client" | "transporteur"; retour: string }) {
  const router = useRouter();
  const [motif, setMotif] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer() {
    setBusy(true); setErreur(null);
    const res = cible === "mission"
      ? await fetch(`/api/missions/${id}/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ motif: motif.trim() }) })
      : await fetch("/api/demandes/modifier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "annuler", demande_id: id, motif: motif.trim() }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); setErreur(j.error ?? "La demande d'annulation n'a pas pu être envoyée."); return; }
    router.push(retour); router.refresh();
  }

  return (
    <>
      <main className="corps">
        <h1 className="q">{cible === "mission" ? "Pourquoi annuler cette mission ?" : "Pourquoi annuler cette demande ?"}</h1>
        <p className="s">{cible === "mission"
          ? "Rien n'est annulé tout de suite : DealBus examine votre motif, prévient l'autre partie, puis valide ou refuse. D'ici là, la mission reste prévue."
          : "Des transporteurs ont déjà répondu : DealBus examine votre motif avant d'annuler. Ils sont prévenus si l'annulation est validée."}</p>
        <label className="zone"><small>Motif (10 caractères au moins)</small>
          <textarea rows={4} placeholder={role === "client" ? "Événement annulé, changement de date impossible…" : "Véhicule immobilisé, conducteur indisponible…"} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </label>
        {role === "transporteur" && <p className="s">Un trajet déclaré annulé puis réalisé en direct est un contournement : la commission reste due et le compte est exclu.</p>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied"><button type="button" className="btn danger" disabled={busy || motif.trim().length < 10} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer la demande d'annulation"}</button></div>
    </>
  );
}
