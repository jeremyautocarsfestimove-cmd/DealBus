import { NextResponse } from "next/server";
import { enAttente } from "@/lib/contre-offre";
import { envoyerPush, envoyerPushAdmins, eurosPush, trajetCourt } from "@/lib/push";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailHtml } from "@/lib/email";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";

// Barème DealBus (identique à la fonction SQL commission_taux)
function commissionTaux(prix: number, source: "devis" | "enchere" | "retour_vide"): number {
  let t = prix <= 2000 ? 9 : prix <= 5000 ? 7 : 5;
  if (source === "enchere") t -= 1;
  return Math.max(t, 3);
}

async function notifierTransporteur(
  admin: ReturnType<typeof createAdminClient>,
  transporteurId: string,
  clientId: string,
  trajet: string,
  prix: number
) {
  await envoyerPush([transporteurId], { titre: "Votre offre est retenue", corps: `${trajet} : le client vous a choisi.`, lien: "/app/pro/offres" });
  if (!process.env.RESEND_API_KEY) return;
  try {
    const [{ data: tUser }, { data: clientProfile }] = await Promise.all([
      admin.auth.admin.getUserById(transporteurId),
      admin.from("profiles").select("nom, telephone, email").eq("id", clientId).single(),
    ]);
    const email = tUser?.user?.email;
    if (!email) return;
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: NOTIF_FROM,
      replyTo: REPLY_TO,
      to: email,
      subject: "🎉 Votre offre a été retenue !",
      text: `Votre offre sur ${trajet} est retenue pour ${prix.toLocaleString("fr-FR")} € TTC. Détails : ${process.env.NEXT_PUBLIC_SITE_URL}/pro`,
      html: emailHtml({
        titre: "Félicitations, votre offre est retenue !",
        paragraphes: [
          `Le client vient de vous sélectionner sur le trajet <strong>${trajet}</strong>.`,
          `<strong>Contact client :</strong> ${clientProfile?.nom ?? "voir votre tableau de bord"}${clientProfile?.telephone ? ` · ${clientProfile.telephone}` : ""}${clientProfile?.email ? ` · ${clientProfile.email}` : ""}`,
        ],
        highlight: { label: "Prix de la mission", value: `${prix.toLocaleString("fr-FR")} € TTC`, detail: "Réglé directement par le client, sans intermédiaire" },
        cta: { label: "Voir ma mission", url: `${process.env.NEXT_PUBLIC_SITE_URL}/pro` },
        note: "Après la prestation, pensez à déclarer la mission terminée : c'est ce qui permet au client de vous laisser un avis et fait progresser votre profil.",
      }),
    });
  } catch {
    // l'email ne doit jamais bloquer la sélection
  }
}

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
    const { data: offre } = await admin
      .from("offres")
      .select("*, demande:demandes(id, client_id, statut, mode, depart_adresse, arrivee_adresse)")
      .eq("id", body.offre_id)
      .single();
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const d = (offre as any)?.demande;
    if (!offre || !d) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });
    if (d.client_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    if (d.statut !== "ouverte") return NextResponse.json({ error: "Demande déjà clôturée" }, { status: 409 });
    // Une proposition de prix en attente engage le client : il la retire avant de retenir une offre
    const { data: propositions } = await admin.from("contre_offres").select("statut, expire_le").eq("demande_id", d.id).eq("statut", "en_attente");
    if ((propositions ?? []).some(enAttente)) return NextResponse.json({ error: "Vous avez une proposition de prix en attente sur cette demande. Retirez-la avant de retenir une offre." }, { status: 409 });

    const prix = Number(offre.prix_ttc);
    const taux = commissionTaux(prix, "devis");

    const { error: mErr } = await admin.from("missions").insert({
      demande_id: d.id,
      client_id: d.client_id,
      transporteur_id: offre.transporteur_id,
      prix_final: prix,
      source: "devis",
      commission_taux: taux,
      commission_montant: Math.round(prix * taux) / 100,
    });
    if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });

    await Promise.all([
      admin.from("offres").update({ statut: "retenue" }).eq("id", offre.id),
      admin.from("offres").update({ statut: "non_retenue" })
        .eq("demande_id", d.id).neq("id", offre.id),
      admin.from("demandes").update({ statut: "confirmee" }).eq("id", d.id),
    ]);

    await notifierTransporteur(admin, offre.transporteur_id, user.id,
      `${d.depart_adresse} → ${d.arrivee_adresse}`, prix);
    // Les transporteurs dont l'offre n'est pas retenue sont prévenus
    try {
      const { data: autres } = await admin.from("offres").select("transporteur_id").eq("demande_id", d.id).neq("id", offre.id);
      await envoyerPush((autres ?? []).map((o: any) => o.transporteur_id), { titre: "Offre non retenue", corps: `${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : le client a choisi une autre offre.`, lien: "/app/pro/offres" });
    } catch { /* jamais bloquant */ }

    await envoyerPushAdmins({ titre: "Réservation confirmée", corps: `${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : ${eurosPush(prix)}, commission ${eurosPush(Math.round(prix * taux) / 100)}.`, lien: `/app/admin/demandes/${d.id}` });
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

  await admin.from("demandes").update({ statut: "confirmee" }).eq("id", demande.id);
  await notifierTransporteur(admin, best.transporteur_id, user.id,
    `${demande.depart_adresse} → ${demande.arrivee_adresse}`, prix);
  return NextResponse.json({ ok: true });
}
