"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";
import { SupprimerMotif } from "../supprimer";
import { MOTIFS_RESERVATION } from "@/lib/motifs";
import { FeuillePayer } from "../feuille";

type Statut = "idle" | "en_attente" | "a_payer" | "validee" | "refusee";

// Réserver un retour à vide : demande au transporteur, puis paiement des frais s'il accepte.
export function ReserverRetour({ retourId, reservationId, prixTransport, initial, titre, perimetre = 0, de = "", vers = "" }: { retourId: string; reservationId: string | null; prixTransport: number; initial: Statut; titre: string; perimetre?: number; de?: string; vers?: string }) {
  const router = useRouter();
  const [statut, setStatut] = useState<Statut>(initial);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ailleurs, setAilleurs] = useState(false);
  const [prise, setPrise] = useState("");
  const [depose, setDepose] = useState("");

  async function reserver() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/retours/reserver", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ retour_id: retourId, prise_en_charge: ailleurs ? prise : "", depose: ailleurs ? depose : "" }) }).catch(() => null);
    if (r?.status === 401) { router.push("/app/connexion?vue=connexion&next=/app/retours"); return; }
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r?.ok) { setErreur(j.error ?? "Ce trajet n'est plus disponible."); return; }
    // Le transporteur est prévenu aussitôt (notification et e-mail)
    if (j.id && j.statut === "en_attente") fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "reservation", id: j.id }) }).catch(() => {});
    setStatut("en_attente"); router.refresh();
  }

  if (statut === "validee") return <span className="pu vert">Réservation confirmée, le transporteur vous contacte</span>;
  if (statut === "en_attente") return (
    <>
      <span className="pu bleu">En attente de réponse du transporteur</span>
      <SupprimerMotif url="/api/retours/gerer" corps={{ action: "annuler_reservation", retour_id: retourId }} motifs={MOTIFS_RESERVATION} bouton="Modifier ou retirer ma demande" valider="Retirer ma demande"
        aide="Votre demande est retirée et le transporteur est prévenu. Vous pourrez la refaire aussitôt, avec un autre lieu si besoin." />
    </>
  );
  if (statut === "a_payer" && reservationId) {
    return (<><span className="s">Le transporteur a accepté. Réglez les frais de service pour confirmer.</span><FeuillePayer cible="retour" id={reservationId} prixTransport={prixTransport} titre={titre} libelle="Payer les frais et confirmer" /></>);
  }
  return (
    <>
      {statut === "refusee" && <span className="s">Votre demande n&apos;a pas été retenue. Vous pouvez la refaire tant que le trajet est disponible.</span>}
      {perimetre > 0 && (ailleurs ? (
        <>
          <div className="champ"><small>Prise en charge (vide : {de})</small>
            <AddressInput value={prise} placeholder="Adresse ou ville en chemin" onChange={setPrise} onSelect={(x) => setPrise(x.label)} />
          </div>
          <div className="champ"><small>Dépose (vide : {vers})</small>
            <AddressInput value={depose} placeholder="Adresse ou ville en chemin" onChange={setDepose} onSelect={(x) => setDepose(x.label)} />
          </div>
          <span className="s">À {perimetre} km du trajet au plus. Le prix ne change pas, le transporteur valide.</span>
        </>
      ) : (
        <button type="button" className="voir lieu" onClick={() => setAilleurs(true)}>Demander un autre lieu de prise en charge ou de dépose</button>
      ))}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button type="button" className="btn" disabled={busy} onClick={reserver}>{busy ? "Envoi…" : statut === "refusee" ? "Redemander ce trajet" : "Réserver"}</button>
    </>
  );
}
