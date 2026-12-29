"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { euros } from "@/lib/frais";

const e0 = (n: number) => `${Number(n).toLocaleString("fr-FR")} €`;

// Le client propose son prix sur une offre (10 % de moins au plus). Sa proposition l'engage :
// si le transporteur l'accepte, la réservation est faite à ce prix.
export function ProposerPrix({ offreId, prix, min, max, lettre }: { offreId: string; prix: number; min: number; max: number; lettre: string }) {
  const [ouverte, setOuverte] = useState(false);
  const [valeur, setValeur] = useState("");
  const [engage, setEngage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!ouverte) return;
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const touche = (ev: KeyboardEvent) => { if (ev.key === "Escape") setOuverte(false); };
    window.addEventListener("keydown", touche);
    return () => { document.body.style.overflow = avant; window.removeEventListener("keydown", touche); };
  }, [ouverte]);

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
    window.location.reload();
  }

  return (
    <>
      <button type="button" className="btn clair" onClick={() => setOuverte(true)}>Proposer mon prix</button>
      {ouverte && (
        <div className="voile-f" onClick={() => setOuverte(false)}>
          <div className="feuille" role="dialog" aria-modal="true" aria-label="Proposer mon prix" onClick={(ev) => ev.stopPropagation()}>
            <span className="poignee" />
            <div className="ligne"><h1 className="q">Proposer mon prix</h1><button type="button" className="fermer" aria-label="Fermer" onClick={() => setOuverte(false)}>✕</button></div>
            <div className="recap">
              <div className="ligne"><span>Offre {lettre}<small>Prix du transporteur</small></span><b>{euros(prix)}</b></div>
              <div className="ligne"><span>Votre proposition<small>Entre {e0(min)} et {e0(max)}</small></span><b>{valide ? e0(n) : "…"}</b></div>
            </div>
            <label className="champ"><small>Votre prix, en €</small>
              <input type="number" inputMode="numeric" min={min} max={max} step={1} placeholder={String(min)} value={valeur} onChange={(ev) => setValeur(ev.target.value)} />
            </label>
            <p className="s">Le transporteur accepte ou refuse sous 48 heures. S&apos;il refuse ou ne répond pas, son offre reste valable à {e0(prix)}.</p>
            <label className="coche"><input type="checkbox" checked={engage} onChange={(ev) => setEngage(ev.target.checked)} />
              <span>Si le transporteur accepte ce prix, la réservation est confirmée à ce montant et je m&apos;engage avec lui, sans autre confirmation de ma part.</span></label>
            {erreur && <p className="erreur" role="alert">{erreur}</p>}
            <button type="button" className="btn" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : valide ? `Proposer ${e0(n)}` : "Envoyer ma proposition"}</button>
          </div>
        </div>
      )}
    </>
  );
}

// Retirer une proposition tant que le transporteur n'a pas répondu
export function RetirerProposition({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function retirer() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/contre-offre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "retirer", id }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); setErreur(d.error ?? "La proposition n'a pas pu être retirée."); setBusy(false); return; }
    window.location.reload();
  }
  return (
    <>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button type="button" className="btn clair" disabled={busy} onClick={retirer}>{busy ? "Retrait…" : "Retirer ma proposition"}</button>
    </>
  );
}

// Réponse du transporteur à une proposition de prix
export function RepondreProposition({ id, prix }: { id: string; prix: number }) {
  const router = useRouter();
  const [choix, setChoix] = useState<null | boolean>(null);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function repondre(accepter: boolean) {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/contre-offre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "repondre", id, accepter }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "Votre réponse n'a pas pu être enregistrée."); setChoix(null); router.refresh(); return; }
    router.refresh();
  }
  if (choix === null) {
    return (
      <>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <div className="duo">
          <button type="button" className="btn clair" onClick={() => setChoix(false)}>Refuser</button>
          <button type="button" className="btn" onClick={() => setChoix(true)}>Accepter {e0(prix)}</button>
        </div>
      </>
    );
  }
  return (
    <>
      <p className="s">{choix ? `La réservation est conclue à ${e0(prix)}. Vous recevez les coordonnées du client, les autres offres sont refusées.` : "Le client est prévenu. Votre offre reste en place à son prix."}</p>
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => setChoix(null)}>Annuler</button>
        <button type="button" className="btn" disabled={busy} onClick={() => repondre(choix)}>{busy ? "Envoi…" : choix ? "Je confirme" : "Je refuse"}</button>
      </div>
    </>
  );
}
