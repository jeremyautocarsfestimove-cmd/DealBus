"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Envoie la relance « Où en êtes-vous ? » à tous les clients qui ont des offres en attente.
export function RelancerGroupe({ n }: { n: number }) {
  const router = useRouter();
  const [demande, setDemande] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function envoyer() {
    setBusy(true);
    const res = await fetch("/api/admin/relance-client", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ groupe: true }) }).catch(() => null);
    const j = await res?.json().catch(() => ({}));
    setBusy(false); setDemande(false);
    if (!res?.ok) { setMessage(j?.error ?? "L'envoi n'a pas abouti."); return; }
    setMessage(`${j.envoyes} client${j.envoyes > 1 ? "s" : ""} relancé${j.envoyes > 1 ? "s" : ""}${j.erreurs?.length ? `, ${j.erreurs.length} en erreur` : ""}.`);
    router.refresh();
  }

  if (message) return <p className="card mb-4 text-sm font-semibold">{message}</p>;
  if (!n) return null;
  return (
    <div className="card mb-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm">{demande
        ? `Envoyer le mail « Où en êtes-vous ? » à ${n} client${n > 1 ? "s" : ""} ?`
        : <><strong>{n} client{n > 1 ? "s" : ""}</strong> {n > 1 ? "ont" : "a"} des offres en attente, sans relance depuis 7 jours.</>}</p>
      {demande ? (
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={busy} onClick={() => setDemande(false)}>Annuler</button>
          <button className="btn-primary disabled:opacity-50" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer"}</button>
        </div>
      ) : <button className="btn-primary" onClick={() => setDemande(true)}>Leur demander où ils en sont</button>}
    </div>
  );
}
