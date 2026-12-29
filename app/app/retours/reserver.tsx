"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { FeuillePayer } from "../feuille";

type Statut = "idle" | "en_attente" | "a_payer" | "validee" | "refusee";

// Réserver un retour à vide : demande au transporteur, puis paiement des frais s'il accepte.
export function ReserverRetour({ retourId, reservationId, prixTransport, initial, titre }: { retourId: string; reservationId: string | null; prixTransport: number; initial: Statut; titre: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [statut, setStatut] = useState<Statut>(initial);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function reserver() {
    setBusy(true); setErreur(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push("/app/connexion?vue=connexion&next=/app/retours"); return; }
    const { data: lignes, error } = statut === "refusee"
      ? await supabase.from("reservations_retour").update({ statut: "en_attente" }).eq("retour_id", retourId).eq("client_id", user.id).select("id")
      : await supabase.from("reservations_retour").insert({ retour_id: retourId, client_id: user.id }).select("id");
    setBusy(false);
    if (error) { setErreur("Ce trajet n'est plus disponible."); return; }
    // Le transporteur est prévenu aussitôt (notification et e-mail)
    const id = lignes?.[0]?.id;
    if (id) fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "reservation", id }) }).catch(() => {});
    setStatut("en_attente"); router.refresh();
  }

  if (statut === "validee") return <span className="pu vert">Réservation confirmée, le transporteur vous contacte</span>;
  if (statut === "en_attente") return <span className="pu bleu">En attente de réponse du transporteur</span>;
  if (statut === "a_payer" && reservationId) {
    return (<><span className="s">Le transporteur a accepté. Réglez les frais de service pour confirmer.</span><FeuillePayer cible="retour" id={reservationId} prixTransport={prixTransport} titre={titre} libelle="Payer les frais et confirmer" /></>);
  }
  return (
    <>
      {statut === "refusee" && <span className="s">Votre demande n&apos;a pas été retenue. Vous pouvez la refaire tant que le trajet est disponible.</span>}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button type="button" className="btn" disabled={busy} onClick={reserver}>{busy ? "Envoi…" : statut === "refusee" ? "Redemander ce trajet" : "Réserver"}</button>
    </>
  );
}
