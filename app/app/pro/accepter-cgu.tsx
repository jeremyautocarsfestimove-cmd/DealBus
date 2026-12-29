"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CGU_VERSION, CGU_DATE } from "@/lib/cgu";

// Écran bloquant de l'appli : les CGU ont changé depuis la dernière acceptation du transporteur.
export function AccepterCguApp({ premiereFois, raisonSociale }: { premiereFois: boolean; raisonSociale: string }) {
  const router = useRouter();
  const [lu, setLu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function accepter() {
    if (!lu) { setErreur("Cochez la case pour continuer."); return; }
    setBusy(true); setErreur(null);
    const res = await fetch("/api/cgu/accepter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contexte: "reconsentement" }) });
    if (!res.ok) { setErreur("Votre acceptation n'a pas pu être enregistrée. Réessayez."); setBusy(false); return; }
    router.refresh();
  }

  return (
    <>
      <main className="corps">
        <h1 className="q">{premiereFois ? "Avant d'accéder aux demandes" : "Nos conditions ont été mises à jour"}</h1>
        <p className="s">
          {premiereFois
            ? `Pour continuer, ${raisonSociale} doit accepter les Conditions Générales d'Utilisation de DealBus (version ${CGU_VERSION} du ${CGU_DATE}).`
            : `La version ${CGU_VERSION} des Conditions Générales d'Utilisation s'applique depuis le ${CGU_DATE}. Relisez-la et acceptez-la pour continuer à recevoir les demandes.`}
        </p>
        <section className="bloc">
          <p className="lab">Ce qui change</p>
          <span className="s"><b>Prix proposé par le client.</b> Sur vos offres, le client peut proposer son prix, jusqu&apos;à 10 % de moins. Vous avez 48 heures pour accepter ou refuser. Dans Mon entreprise, vous pouvez régler une baisse acceptée d&apos;office (5 ou 10 %) : la réservation est alors conclue sans attendre votre réponse (article 7).</span>
          <span className="s"><b>Commission sur le prix accepté.</b> Elle garde le taux affiché à l&apos;envoi de votre offre (article 12).</span>
        </section>
        <section className="bloc">
          <p className="lab">Ce qui ne change pas</p>
          <span className="s">Commission seulement si le client vous choisit : 9 % jusqu&apos;à 2 000 €, 7 % de 2 001 à 5 000 €, 5 % au-delà. Elle est facturée 30 jours avant le départ, ou dès la réservation si le départ est plus proche.</span>
          <span className="s">Le client vous règle le transport en direct. Toute prestation issue d&apos;une mise en relation DealBus donne lieu à commission pendant 12 mois (article 14).</span>
        </section>
        <Link href="/app/cgu" className="lien2">Lire les CGU complètes</Link>
        <label className="coche"><input type="checkbox" checked={lu} onChange={(e) => { setErreur(null); setLu(e.target.checked); }} />
          <span>J&apos;ai lu et j&apos;accepte les Conditions Générales d&apos;Utilisation de DealBus (version {CGU_VERSION}), au nom de {raisonSociale}.</span></label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <p className="s c">Votre acceptation est horodatée et conservée (date, version, adresse IP).</p>
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={accepter}>{busy ? "Enregistrement…" : "J'accepte et je continue"}</button></div>
    </>
  );
}
