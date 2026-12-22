"use client";

import { useEffect, useState } from "react";
import { calculFrais, euros } from "@/lib/frais";

// Feuille de réservation qui monte du bas de l'écran (maquette validée, écran 4).
// Détail du prix, grille d'annulation, les deux consentements, puis le paiement des frais de service chez Stripe.
const PALIERS = [["0 %", "plus de 30 j"], ["30 %", "30 à 15 j"], ["50 %", "14 à 8 j"], ["100 %", "moins de 8 j"]];

export function FeuillePayer({ cible, id, prixTransport, titre, libelle }: { cible: "offre" | "retour"; id: string; prixTransport: number; titre: string; libelle?: string }) {
  const f = calculFrais(prixTransport);
  const [ouverte, setOuverte] = useState(false);
  const [renonciation, setRenonciation] = useState(false);
  const [conditions, setConditions] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Feuille ouverte : la page derrière ne défile plus, et Échap la referme
  useEffect(() => {
    if (!ouverte) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") setOuverte(false); };
    window.addEventListener("keydown", touche);
    return () => { document.body.style.overflow = avant; window.removeEventListener("keydown", touche); };
  }, [ouverte]);

  async function payer() {
    setErreur(null);
    if (!renonciation || !conditions) { setErreur("Cochez les deux cases pour continuer."); return; }
    setBusy(true);
    const r = await fetch("/api/paiement/frais", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cible, id, renonciation, conditions }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.url) { setErreur(d.error ?? "Le paiement n'a pas pu s'ouvrir."); setBusy(false); return; }
    window.location.href = d.url;
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => setOuverte(true)}>{libelle ?? `Réserver · ${euros(f.total)}`}</button>
      {ouverte && (
        <div className="voile-f" onClick={() => setOuverte(false)}>
          <div className="feuille" role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()}>
            <span className="poignee" />
            <div className="ligne"><h1 className="q">{titre}</h1><button type="button" className="fermer" aria-label="Fermer" onClick={() => setOuverte(false)}>✕</button></div>
            <div className="recap">
              <div className="ligne"><span>Transport<small>À régler au transporteur</small></span><b>{euros(prixTransport)}</b></div>
              <div className="ligne"><span>Frais de service DealBus<small>À payer maintenant, non remboursables</small></span><b>{euros(f.ttc)}</b></div>
              <div className="ligne tot"><span>Total</span><span className="px">{euros(f.total)}</span></div>
            </div>
            <p className="lab">Si vous annulez le transport</p>
            <div className="paliers">{PALIERS.map(([p, q]) => <span key={p}><b>{p}</b>{q}</span>)}</div>
            <p className="s">Part du transport due au transporteur. S&apos;il annule, votre demande est relancée sans nouveaux frais.</p>
            <label className="coche"><input type="checkbox" checked={renonciation} onChange={(e) => setRenonciation(e.target.checked)} />
              <span>Je demande la mise en relation immédiate et je renonce à mon droit de rétractation sur les frais de service.</span></label>
            <label className="coche"><input type="checkbox" checked={conditions} onChange={(e) => setConditions(e.target.checked)} />
              <span>J&apos;accepte les conditions d&apos;annulation et les <a href="/app/cgu">CGU de DealBus</a>.</span></label>
            {erreur && <p className="erreur" role="alert">{erreur}</p>}
            <button type="button" className="btn" disabled={busy} onClick={payer}>{busy ? "Ouverture du paiement…" : `Payer ${euros(f.ttc)} et réserver`}</button>
            <p className="s c">Paiement sécurisé par carte</p>
          </div>
        </div>
      )}
    </>
  );
}

// Retenir une offre sans paiement en ligne (écoles, collectivités, ou frais de service éteints), en deux temps.
export function RetenirApp({ offreId }: { offreId: string }) {
  const [confirme, setConfirme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function retenir() {
    setBusy(true); setErreur(null);
    const res = await fetch("/api/selection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "retenir_offre", offre_id: offreId }) });
    if (!res.ok) { const b = await res.json().catch(() => ({})); setErreur(b.error ?? "L'offre n'a pas pu être retenue."); setBusy(false); return; }
    window.location.reload();
  }
  if (!confirme) return <button type="button" className="btn" onClick={() => setConfirme(true)}>Retenir cette offre</button>;
  return (
    <>
      <p className="s">Vous vous engagez avec ce transporteur. Ses coordonnées s&apos;affichent, et les autres offres sont refusées.</p>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => setConfirme(false)}>Annuler</button>
        <button type="button" className="btn" disabled={busy} onClick={retenir}>{busy ? "Confirmation…" : "Je confirme"}</button>
      </div>
    </>
  );
}
