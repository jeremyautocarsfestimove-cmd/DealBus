import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { FEATURES } from "@/lib/features";
import { calculFrais, fraisPayesParClient, GRILLE_VERSION } from "@/lib/frais";
import { stripe, stripeConfigure } from "@/lib/stripe";

// Ouvre le paiement en ligne des frais de service DealBus, pour une offre de devis ou un retour à vide.
// Le client a coché la renonciation au droit de rétractation et l'acceptation des conditions d'annulation :
// la date et l'adresse IP sont conservées avec le paiement.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function POST(req: Request) {
  if (!FEATURES.fraisService) return NextResponse.json({ error: "Paiement en ligne indisponible." }, { status: 404 });
  if (!stripeConfigure()) return NextResponse.json({ error: "Le paiement en ligne n'est pas encore configuré." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as { cible?: string; id?: string; renonciation?: boolean; conditions?: boolean };
  if (!b.id || (b.cible !== "offre" && b.cible !== "retour")) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  if (b.renonciation !== true || b.conditions !== true) {
    return NextResponse.json({ error: "Cochez les deux cases pour continuer." }, { status: 400 });
  }

  const admin = createAdminClient();
  const origine = new URL(req.url).origin;
  let prixTransport = 0, libelle = "", annuler = `${origine}/mes-demandes`;
  const ligne: Record<string, any> = { cible: b.cible, client_id: user.id };

  if (b.cible === "offre") {
    const { data: offre } = await admin.from("offres")
      .select("id, prix_ttc, transporteur_id, statut, demande:demandes(id, numero, client_id, statut, organisme, depart_adresse, arrivee_adresse)")
      .eq("id", b.id).single();
    const d = (offre as any)?.demande;
    if (!offre || !d) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });
    if (d.client_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    if (d.statut !== "ouverte") return NextResponse.json({ error: "Demande déjà clôturée" }, { status: 409 });
    if (!fraisPayesParClient(d.organisme)) return NextResponse.json({ error: "Cette demande ne passe pas par le paiement en ligne." }, { status: 409 });
    prixTransport = Number(offre.prix_ttc);
    libelle = `Demande n° ${d.numero} : ${d.depart_adresse} → ${d.arrivee_adresse}`;
    annuler = `${origine}/mes-demandes/${d.id}`;
    Object.assign(ligne, { offre_id: offre.id, demande_id: d.id, transporteur_id: offre.transporteur_id });
  } else {
    const { data: resa } = await admin.from("reservations_retour").select("id, client_id, statut, retour:retours_vide(*)").eq("id", b.id).single();
    const retour = (resa as any)?.retour;
    if (!resa || !retour) return NextResponse.json({ error: "Réservation introuvable" }, { status: 404 });
    if (resa.client_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    if (resa.statut !== "a_payer") return NextResponse.json({ error: "Cette réservation n'attend pas de paiement." }, { status: 409 });
    prixTransport = Number(retour.prix_fixe);
    libelle = `Retour à vide : ${retour.depart_adresse} → ${retour.arrivee_adresse}`;
    annuler = `${origine}/retours`;
    Object.assign(ligne, { reservation_id: resa.id, transporteur_id: retour.transporteur_id });
  }

  const f = calculFrais(prixTransport);
  const maintenant = new Date().toISOString();
  const { data: paiement, error } = await admin.from("frais_paiements").insert({
    ...ligne,
    prix_transport: prixTransport, taux: f.taux, frais_ht: f.ht, tva: f.tva, frais_ttc: f.ttc,
    renonciation_retractation_at: maintenant, conditions_acceptees_at: maintenant, grille_version: GRILLE_VERSION,
    ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
  }).select("id").single();
  if (error || !paiement) return NextResponse.json({ error: "Le paiement n'a pas pu être préparé. Réessayez dans un instant." }, { status: 500 });

  try {
    const session = await stripe("POST", "/checkout/sessions", {
      mode: "payment",
      locale: "fr",
      customer_email: user.email,
      client_reference_id: paiement.id,
      success_url: `${origine}/paiement/retour?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: annuler,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: Math.round(f.ttc * 100),
          product_data: { name: "Frais de service DealBus", description: `${libelle}. Frais de mise en relation, TVA 20 % comprise. Le transport se règle directement avec le transporteur.` },
        },
      }],
      metadata: { paiement_id: paiement.id, cible: b.cible },
      payment_intent_data: { description: `Frais de service DealBus. ${libelle}`, metadata: { paiement_id: paiement.id } },
    });
    await admin.from("frais_paiements").update({ stripe_session_id: session.id }).eq("id", paiement.id);
    return NextResponse.json({ url: session.url });
  } catch (e) {
    await admin.from("frais_paiements").delete().eq("id", paiement.id);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Paiement indisponible." }, { status: 502 });
  }
}
