"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MOTIF_MIN } from "@/lib/motifs";

// Site : supprimer ou annuler avec un motif à choisir. « Autre » demande une précision.
export function SupprimerMotifSite({ url, methode = "POST", corps, motifs, bouton, aide, valider = "Supprimer" }: {
  url: string; methode?: "POST" | "PATCH"; corps: Record<string, unknown>; motifs: string[]; bouton: string; aide: string; valider?: string;
}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [choix, setChoix] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const autre = choix === "Autre";
  const motif = autre ? detail.trim() : detail.trim() ? `${choix} : ${detail.trim()}` : choix;

  async function envoyer() {
    setBusy(true); setErreur(null);
    const r = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...corps, motif }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r?.ok) { setErreur(j.error ?? "L'action n'a pas pu être enregistrée."); return; }
    setOuvert(false); router.refresh();
  }

  if (!ouvert) return <button type="button" className="btn-ghost text-xs px-4 py-2 text-[#B3261E]" onClick={() => setOuvert(true)}>{bouton}</button>;
  return (
    <div className="mt-3 pt-3 border-t border-ligne space-y-3 text-left">
      <p className="text-[13px]">{aide}</p>
      <select className="input" value={choix} onChange={(e) => setChoix(e.target.value)} aria-label="Motif">
        <option value="">Choisir un motif</option>
        {motifs.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      {choix && <textarea className="input" rows={2} value={detail} onChange={(e) => setDetail(e.target.value)}
        placeholder={autre ? `Précisez (${MOTIF_MIN} caractères au moins)` : "Précision, si vous le souhaitez"} />}
      {erreur && <p className="text-[13px] text-[#C2410C]" role="alert">{erreur}</p>}
      <div className="flex gap-3">
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => setOuvert(false)}>Garder</button>
        <button type="button" className="btn-primary disabled:opacity-50" disabled={busy || motif.length < MOTIF_MIN} onClick={envoyer}>{busy ? "Envoi…" : valider}</button>
      </div>
    </div>
  );
}
