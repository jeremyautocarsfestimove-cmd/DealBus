// Suite d'un paiement Stripe des frais de service : enregistre la réservation une seule fois,
// que l'appel vienne du retour du client sur le site ou de la notification de Stripe.
// SERVEUR UNIQUEMENT.
import { createAdminClient } from "./supabase/admin";
import { stripe } from "./stripe";
import { confirmerOffre, confirmerRetour } from "./selection";

export type SuitePaiement =
  | { etat: "confirme"; cible: "offre" | "retour"; demandeId: string | null }
  | { etat: "en_attente" }            // Stripe n'a pas encore confirmé le paiement
  | { etat: "a_traiter"; raison: string } // payé, mais la réservation n'a pas pu être enregistrée
  | { etat: "inconnu" };

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function finaliserPaiementFrais(sessionId: string): Promise<SuitePaiement> {
  const admin = createAdminClient();
  const { data: p } = await admin.from("frais_paiements").select("*").eq("stripe_session_id", sessionId).maybeSingle();
  if (!p) return { etat: "inconnu" };
  if (p.statut === "paye") return { etat: "confirme", cible: p.cible, demandeId: p.demande_id };
  if (p.statut === "a_traiter") return { etat: "a_traiter", raison: "Paiement reçu, réservation à régulariser." };

  const session = await stripe("GET", `/checkout/sessions/${sessionId}`);
  if (session.payment_status !== "paid") return { etat: "en_attente" };

  // Verrou : un seul appel passe de « en_attente » à « en_cours », l'autre s'arrête là.
  const { data: pris } = await admin.from("frais_paiements")
    .update({ statut: "en_cours", stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : null })
    .eq("id", p.id).eq("statut", "en_attente").select("id");
  if (!pris?.length) return { etat: "en_attente" };

  const frais = { paiementId: p.id, fraisTtc: Number(p.frais_ttc) };
  const r = p.cible === "offre"
    ? await confirmerOffre(admin, p.offre_id, p.client_id, frais)
    : await confirmerRetour(admin, p.reservation_id, frais);

  if (!r.ok) {
    // Cas rare : la demande a été clôturée ou le trajet pris entre l'ouverture du paiement et sa validation.
    await admin.from("frais_paiements").update({ statut: "a_traiter", paye_at: new Date().toISOString() }).eq("id", p.id);
    return { etat: "a_traiter", raison: r.error };
  }
  await admin.from("frais_paiements").update({ statut: "paye", paye_at: new Date().toISOString() }).eq("id", p.id);
  return { etat: "confirme", cible: p.cible, demandeId: p.demande_id };
}
