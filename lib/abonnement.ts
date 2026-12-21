// Abonnement à la bourse entre confrères. SERVEUR UNIQUEMENT.
import { createAdminClient } from "./supabase/admin";
import { stripe } from "./stripe";

export const PRIX_BOURSE_LOOKUP = "bourse_confreres_mensuel";

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function abonnementBourse(transporteurId: string): Promise<{ actif: boolean; statut: string | null; jusqua: string | null; client: string | null }> {
  const { data } = await createAdminClient().from("abonnements_bourse").select("*").eq("transporteur_id", transporteurId).maybeSingle();
  if (!data) return { actif: false, statut: null, jusqua: null, client: null };
  const enCours = ["active", "trialing"].includes(data.statut);
  // Abonnement résilié : l'accès reste ouvert jusqu'à la fin de la période déjà payée
  const periodePayee = !!data.jusqua && new Date(data.jusqua).getTime() > Date.now() && data.statut !== "incomplete";
  return { actif: enCours || periodePayee, statut: data.statut, jusqua: data.jusqua, client: data.stripe_customer_id };
}

// Fin de période : à la racine de l'abonnement ou sur sa première ligne selon la version de l'API Stripe
const finPeriode = (sub: any): string | null => {
  const t = sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end;
  return t ? new Date(t * 1000).toISOString() : null;
};

// Enregistre l'état d'un abonnement Stripe. `transporteurId` est connu à la création ; ensuite on retrouve la ligne par l'identifiant Stripe.
export async function enregistrerAbonnement(sub: any, transporteurId?: string | null) {
  const admin = createAdminClient();
  const id = transporteurId ?? sub?.metadata?.transporteur_id ?? null;
  const valeurs = {
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
    stripe_subscription_id: sub.id,
    statut: sub.status,
    jusqua: finPeriode(sub),
    updated_at: new Date().toISOString(),
  };
  if (id) await admin.from("abonnements_bourse").upsert({ transporteur_id: id, ...valeurs });
  else await admin.from("abonnements_bourse").update(valeurs).eq("stripe_subscription_id", sub.id);
}

// Après le paiement : lit la session Stripe et enregistre l'abonnement (utile aussi si la notification Stripe tarde)
export async function synchroniserDepuisSession(sessionId: string, transporteurId: string) {
  const session = await stripe("GET", `/checkout/sessions/${sessionId}`);
  if (session.mode !== "subscription" || session.metadata?.transporteur_id !== transporteurId || !session.subscription) return;
  const sub = await stripe("GET", `/subscriptions/${typeof session.subscription === "string" ? session.subscription : session.subscription.id}`);
  await enregistrerAbonnement(sub, transporteurId);
}
