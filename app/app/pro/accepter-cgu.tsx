"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CGU_VERSION, CGU_DATE } from "@/lib/cgu";

// Fenêtre bloquante de l'appli : les CGU ont changé depuis la dernière acceptation du transporteur.
// Elle arrive par-dessus l'écran en cours et ne se ferme qu'en acceptant.
export function AccepterCguApp({ premiereFois, raisonSociale }: { premiereFois: boolean; raisonSociale: string }) {
  const router = useRouter();
  const [lu, setLu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // L'écran derrière ne défile pas tant que la fenêtre est ouverte
  useEffect(() => {
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = avant; };
  }, []);

  async function accepter() {
    if (!lu) { setErreur("Cochez la case pour continuer."); return; }
    setBusy(true); setErreur(null);
    const res = await fetch("/api/cgu/accepter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contexte: "reconsentement" }) });
    if (!res.ok) { setErreur("Votre acceptation n'a pas pu être enregistrée. Réessayez."); setBusy(false); return; }
    router.refresh();
  }

  return (
    <div className="voile-c">
      <div className="fenetre" role="dialog" aria-modal="true" aria-label="Conditions Générales d'Utilisation">
        <h1 className="q">{premiereFois ? "Avant d'accéder aux demandes" : "Nos conditions ont été mises à jour"}</h1>
        <p className="s">
          {premiereFois
            ? `${raisonSociale} doit accepter les Conditions Générales d'Utilisation de DealBus, version ${CGU_VERSION} du ${CGU_DATE}.`
            : `Version ${CGU_VERSION}, en vigueur depuis le ${CGU_DATE}.`}
        </p>
        <div className="points">
          <p><b>Prix proposé par le client.</b> Sur vos offres, il peut proposer jusqu&apos;à 10 % de moins. Vous acceptez ou refusez sous 48 heures, ou vous réglez une baisse acceptée d&apos;office dans Mon entreprise.</p>
          <p><b>Commission.</b> Elle se calcule sur le prix accepté, au taux de votre offre : 9 % jusqu&apos;à 2 000 €, 7 % jusqu&apos;à 5 000 €, 5 % au-delà, due seulement si le client vous choisit.</p>
        </div>
        <Link href="/app/cgu" className="lien2">Lire les CGU complètes</Link>
        <label className="coche"><input type="checkbox" checked={lu} onChange={(e) => { setErreur(null); setLu(e.target.checked); }} />
          <span>J&apos;ai lu et j&apos;accepte les CGU de DealBus (version {CGU_VERSION}), au nom de {raisonSociale}.</span></label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button type="button" className="btn" disabled={busy} onClick={accepter}>{busy ? "Enregistrement…" : "J'accepte et je continue"}</button>
        <Link href="/app/compte" className="petit">Mon compte</Link>
      </div>
    </div>
  );
}
