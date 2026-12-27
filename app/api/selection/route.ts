import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { envoyerPushAdmins, eurosPush } from "@/lib/push";
import { commissionTaux, confirmerOffre, notifierTransporteur } from "@/lib/selection";
import { fraisPayesParClient } from "@/lib/frais";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const body = (await req.json()) as
    | { action: "retenir_offre"; offre_id: string }
    | { action: "valider_enchere" | "refuser_enchere"; demande_id: string };

  const admin = createAdminClient();

  /* ---------- DEVIS : retenir une offre ---------- */
  if (body.action === "retenir_offre") {
    // Frais de service activés : la réservation passe par le paiement en ligne (/api/paiement/frais),
    // sauf pour les clients publics qui paient par mandat administratif.
    const { data: o } = await admin.from("offres").select("demande:demandes(organisme)").eq("id", body.offre_id).maybeSingle();
    /* eslint-disable @typescript-eslint/no-explicit-any */
    if (fraisPayesParClient((o as any)?.demande?.organisme)) {
      return NextResponse.json({ error: "La réservation de cette offre passe par le paiement des frais de service." }, { status: 409 });
    }
    const r = await confirmerOffre(admin, body.offre_id, user.id);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true });
  }

  /* ---------- ENCHÈRE : valider ou refuser après clôture ---------- */
  const { data: demande } = await admin
    .from("demandes").select("*").eq("id", body.demande_id).single();
  if (!demande) return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
  if (demande.client_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  if (demande.statut !== "ouverte") return NextResponse.json({ error: "Demande déjà clôturée" }, { status: 409 });
  if (demande.mode !== "enchere") return NextResponse.json({ error: "Pas une enchère" }, { status: 400 });
  if (demande.enchere_fin && new Date(demande.enchere_fin) > new Date()) {
    return NextResponse.json({ error: "L'enchère est encore en cours" }, { status: 409 });
  }

  if (body.action === "refuser_enchere") {
    await admin.from("demandes").update({ statut: "expiree" }).eq("id", demande.id);
    return NextResponse.json({ ok: true });
  }

  // valider_enchere : la meilleure (plus basse) relance gagne
  const { data: best } = await admin
    .from("bids")
    .select("transporteur_id, prix_ttc")
    .eq("demande_id", demande.id)
    .order("prix_ttc", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!best) return NextResponse.json({ error: "Aucune enchère reçue" }, { status: 409 });

  const prix = Number(best.prix_ttc);
  const taux = commissionTaux(prix, "enchere");

  const { error: mErr } = await admin.from("missions").insert({
    demande_id: demande.id,
    client_id: demande.client_id,
    transporteur_id: best.transporteur_id,
    prix_final: prix,
    source: "enchere",
    commission_taux: taux,
    commission_montant: Math.round(prix * taux) / 100,
  });
  if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });
  await envoyerPushAdmins({ titre: "Réservation confirmée", corps: `${eurosPush(prix)}, commission ${eurosPush(Math.round(prix * taux) / 100)}.`, lien: `/app/admin/demandes/${demande.id}` });

  await admin.from("demandes").update({ statut: "confirmee" }).eq("id", demande.id);
  await notifierTransporteur(admin, best.transporteur_id, user.id,
    `${demande.depart_adresse} → ${demande.arrivee_adresse}`, prix);
  return NextResponse.json({ ok: true });
}
