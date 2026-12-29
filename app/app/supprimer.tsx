"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MOTIF_MIN } from "@/lib/motifs";

// Supprimer ou annuler avec un motif à choisir. « Autre » demande une précision.
export function SupprimerMotif({ url, methode = "POST", corps, motifs, bouton, aide, valider = "Supprimer", apres, direct = false, onFermer }: {
  url: string; methode?: "POST" | "PATCH"; corps: Record<string, unknown>; motifs: string[]; bouton: string; aide: string; valider?: string; apres?: string;
  direct?: boolean; onFermer?: () => void;   // direct : déjà ouvert, le bouton est tenu par le parent
}) {
  const router = useRouter();
  const [ouvert, setOuvertBrut] = useState(direct);
  const setOuvert = (v: boolean) => { setOuvertBrut(v); if (!v) onFermer?.(); };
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
    setOuvert(false);
    if (apres) router.push(apres);
    router.refresh();
  }

  if (!ouvert) return <button type="button" className="btn clair rouge" onClick={() => setOuvert(true)}>{bouton}</button>;
  return (
    <>
      <span className="s">{aide}</span>
      <div className="mult motifs">
        {motifs.map((m) => <button key={m} type="button" aria-pressed={choix === m} className={`chip ${choix === m ? "on" : ""}`} onClick={() => setChoix(m)}>{m}</button>)}
      </div>
      {choix && (
        <label className="zone"><small>{autre ? `Précisez (${MOTIF_MIN} caractères au moins)` : "Précision, si vous le souhaitez"}</small>
          <textarea rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} />
        </label>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => setOuvert(false)}>Garder</button>
        <button type="button" className="btn danger" disabled={busy || motif.length < MOTIF_MIN} onClick={envoyer}>{busy ? "Envoi…" : valider}</button>
      </div>
    </>
  );
}
