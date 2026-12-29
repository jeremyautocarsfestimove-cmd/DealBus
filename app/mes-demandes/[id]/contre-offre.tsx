"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const e0 = (n: number) => `${Number(n).toLocaleString("fr-FR")} €`;

// Le client propose son prix sur une offre (10 % de moins au plus). Sa proposition l'engage.
export function ProposerPrixSite({ offreId, prix, min, max }: { offreId: string; prix: number; min: number; max: number }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [valeur, setValeur] = useState("");
  const [engage, setEngage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const n = Math.round(Number(valeur.replace(/\s/g, "").replace(",", ".")));
  const valide = valeur.trim() !== "" && Number.isFinite(n) && n >= min && n <= max;

  async function envoyer() {
    setErreur(null);
    if (!valide) { setErreur(`Proposez un prix entre ${e0(min)} et ${e0(max)}.`); return; }
    if (!engage) { setErreur("Cochez la case pour confirmer votre engagement."); return; }
    setBusy(true);
    const r = await fetch("/api/contre-offre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "proposer", offre_id: offreId, prix: n, engagement: true }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErreur(d.error ?? "Votre proposition n'a pas pu être envoyée."); setBusy(false); return; }
    router.refresh();
  }

  if (!ouvert) return <button type="button" className="btn-ghost w-full mt-2.5" onClick={() => setOuvert(true)}>Proposer mon prix</button>;
  return (
    <div className="mt-3 border border-ligne rounded-sm p-4">
      <p className="font-semibold text-sm mb-1">Proposer mon prix</p>
      <p className="text-[12.5px] text-blanc-dim mb-3">Entre {e0(min)} et {e0(max)}. Le transporteur accepte ou refuse sous 48 heures. S&apos;il refuse ou ne répond pas, son offre reste valable à {e0(prix)}.</p>
      <input className="input mb-3" type="number" inputMode="numeric" min={min} max={max} step={1} placeholder={`${min}`} value={valeur} onChange={(ev) => setValeur(ev.target.value)} aria-label="Votre prix, en euros" />
      <label className="flex items-start gap-2.5 text-[12.5px] text-blanc-dim mb-3 cursor-pointer">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#E8A63D]" checked={engage} onChange={(ev) => setEngage(ev.target.checked)} />
        <span>Si le transporteur accepte ce prix, la réservation est confirmée à ce montant et je m&apos;engage avec lui, sans autre confirmation de ma part.</span>
      </label>
      {erreur && <p className="font-mono text-xs text-[#E8735D] mb-3" role="alert">{erreur}</p>}
      <div className="flex gap-2.5">
        <button type="button" className="btn-ghost flex-1" disabled={busy} onClick={() => { setOuvert(false); setErreur(null); }}>Annuler</button>
        <button type="button" className="btn-primary flex-1 disabled:opacity-50" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : valide ? `Proposer ${e0(n)}` : "Envoyer"}</button>
      </div>
    </div>
  );
}

export function RetirerPropositionSite({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function retirer() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/contre-offre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "retirer", id }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); setErreur(d.error ?? "La proposition n'a pas pu être retirée."); setBusy(false); return; }
    router.refresh();
  }
  return (
    <>
      {erreur && <p className="font-mono text-xs text-[#E8735D] mt-2" role="alert">{erreur}</p>}
      <button type="button" className="btn-ghost w-full mt-3 disabled:opacity-50" disabled={busy} onClick={retirer}>{busy ? "Retrait…" : "Retirer ma proposition"}</button>
    </>
  );
}

// Réponse du transporteur à une proposition de prix (espace pro sur ordinateur)
export function RepondrePropositionSite({ id, prix }: { id: string; prix: number }) {
  const router = useRouter();
  const [choix, setChoix] = useState<null | boolean>(null);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function repondre(accepter: boolean) {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/contre-offre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "repondre", id, accepter }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "Votre réponse n'a pas pu être enregistrée."); setChoix(null); }
    router.refresh();
  }
  return (
    <div>
      {erreur && <p className="text-[12.5px] text-[#C2410C] mb-2" role="alert">{erreur}</p>}
      {choix === null ? (
        <div className="flex gap-2.5 flex-wrap">
          <button type="button" className="btn border border-[#D9D7D2] text-[#111] bg-white" onClick={() => setChoix(false)}>Refuser</button>
          <button type="button" className="btn bg-[#111] text-white" onClick={() => setChoix(true)}>Accepter {e0(prix)}</button>
        </div>
      ) : (
        <>
          <p className="text-[13px] text-[#55534E] mb-2.5">{choix ? `La réservation est conclue à ${e0(prix)}. Vous recevez les coordonnées du client, les autres offres sont refusées.` : "Le client est prévenu. Votre offre reste en place à son prix."}</p>
          <div className="flex gap-2.5 flex-wrap">
            <button type="button" className="btn border border-[#D9D7D2] text-[#111] bg-white" disabled={busy} onClick={() => setChoix(null)}>Annuler</button>
            <button type="button" className="btn bg-[#111] text-white disabled:opacity-50" disabled={busy} onClick={() => repondre(choix)}>{busy ? "Envoi…" : choix ? "Je confirme" : "Je refuse"}</button>
          </div>
        </>
      )}
    </div>
  );
}
