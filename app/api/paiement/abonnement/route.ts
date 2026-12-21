import { NextResponse } from "next/server";
import { FEATURES } from "@/lib/features";
import { contexteTransporteur } from "@/lib/pro";
import { stripe, stripeConfigure, tauxTva20 } from "@/lib/stripe";
import { abonnementBourse, PRIX_BOURSE_LOOKUP } from "@/lib/abonnement";

// Ouvre le paiement de l'abonnement à la bourse entre confrères (9,99 € HT par mois, TVA en plus).
export async function POST(req: Request) {
  if (!FEATURES.bourse) return NextResponse.json({ error: "Indisponible." }, { status: 404 });
  if (!stripeConfigure()) return NextResponse.json({ error: "Le paiement en ligne n'est pas encore configuré." }, { status: 503 });
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") return NextResponse.json({ error: "Réservé aux transporteurs validés." }, { status: 403 });

  const abo = await abonnementBourse(ctx.user.id);
  if (abo.actif && abo.statut !== "canceled") return NextResponse.json({ error: "Vous êtes déjà abonné." }, { status: 409 });

  try {
    const prix = await stripe("GET", "/prices", { lookup_keys: [PRIX_BOURSE_LOOKUP], active: true, limit: 1 });
    const prixId = prix.data?.[0]?.id;
    if (!prixId) return NextResponse.json({ error: "Le tarif de l'abonnement est introuvable dans Stripe." }, { status: 500 });
    const origine = new URL(req.url).origin;
    const session = await stripe("POST", "/checkout/sessions", {
      mode: "subscription",
      locale: "fr",
      ...(abo.client ? { customer: abo.client } : { customer_email: ctx.user.email }),
      client_reference_id: ctx.user.id,
      line_items: [{ price: prixId, quantity: 1 }],
      subscription_data: { default_tax_rates: [await tauxTva20()], metadata: { transporteur_id: ctx.user.id } },
      metadata: { transporteur_id: ctx.user.id, objet: "bourse" },
      success_url: `${origine}/pro/bourse?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origine}/pro/bourse`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Paiement indisponible." }, { status: 502 });
  }
}
