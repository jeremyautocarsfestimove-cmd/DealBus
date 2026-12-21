import { NextResponse } from "next/server";
import { contexteTransporteur } from "@/lib/pro";
import { stripe, stripeConfigure } from "@/lib/stripe";
import { abonnementBourse } from "@/lib/abonnement";

// Ouvre l'espace Stripe où le transporteur gère son abonnement (moyen de paiement, factures, résiliation).
export async function POST(req: Request) {
  if (!stripeConfigure()) return NextResponse.json({ error: "Indisponible." }, { status: 503 });
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  const abo = await abonnementBourse(ctx.user.id);
  if (!abo.client) return NextResponse.json({ error: "Aucun abonnement à gérer." }, { status: 404 });
  try {
    const session = await stripe("POST", "/billing_portal/sessions", { customer: abo.client, return_url: `${new URL(req.url).origin}/pro/bourse` });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Indisponible." }, { status: 502 });
  }
}
