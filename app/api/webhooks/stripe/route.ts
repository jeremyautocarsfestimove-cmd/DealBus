import { NextResponse } from "next/server";
import { signatureValide, stripe } from "@/lib/stripe";
import { finaliserPaiementFrais } from "@/lib/paiement";
import { enregistrerAbonnement } from "@/lib/abonnement";

// Notifications de Stripe. À déclarer dans Stripe avec l'adresse https://dealbus.fr/api/webhooks/stripe
// et les événements : checkout.session.completed, checkout.session.async_payment_succeeded,
// customer.subscription.updated, customer.subscription.deleted.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function POST(req: Request) {
  const corps = await req.text();
  if (!signatureValide(corps, req.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }
  let evt: any;
  try { evt = JSON.parse(corps); } catch { return NextResponse.json({ error: "Corps illisible" }, { status: 400 }); }
  const objet = evt?.data?.object;

  try {
    if (evt.type === "checkout.session.completed" || evt.type === "checkout.session.async_payment_succeeded") {
      if (objet.mode === "payment") await finaliserPaiementFrais(objet.id);
      if (objet.mode === "subscription" && objet.subscription) {
        const sub = await stripe("GET", `/subscriptions/${objet.subscription}`);
        await enregistrerAbonnement(sub, objet.metadata?.transporteur_id ?? null);
      }
    }
    if (evt.type === "customer.subscription.updated" || evt.type === "customer.subscription.deleted") {
      await enregistrerAbonnement(objet);
    }
  } catch (e) {
    // Réponse 500 : Stripe renverra la notification plus tard
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur" }, { status: 500 });
  }
  return NextResponse.json({ recu: true });
}
