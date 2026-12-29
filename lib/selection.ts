// Confirmation d'une offre ou d'un retour à vide : création de la mission, clôture, e-mails.
// SERVEUR UNIQUEMENT. Partagé entre la sélection directe et le retour de paiement Stripe.
import { envoyerPush, envoyerPushAdmins, eurosPush, trajetCourt } from "@/lib/push";
import { Resend } from "resend";
import type { createAdminClient } from "./supabase/admin";
import { emailHtml } from "./email";
import { NOTIF_FROM, REPLY_TO } from "./expediteur";

type Admin = ReturnType<typeof createAdminClient>;
export type FraisClient = { paiementId: string; fraisTtc: number };
type Resultat = { ok: true; demandeId?: string } | { ok: false; error: string; status: number };

// Barème DealBus (identique à la fonction SQL commission_taux)
export function commissionTaux(prix: number, source: "devis" | "enchere" | "retour_vide"): number {
  let t = prix <= 2000 ? 9 : prix <= 5000 ? 7 : 5;
  if (source === "enchere") t -= 1;
  return Math.max(t, 3);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function notifierTransporteur(admin: Admin, transporteurId: string, clientId: string, trajet: string, prix: number, sansCommission = false, sansPush = false) {
  if (!sansPush) await envoyerPush([transporteurId], { titre: "Votre offre est retenue", corps: `${trajet} : le client vous a choisi.`, lien: "/app/pro/offres" });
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
        highlight: {
          label: "Prix de la mission",
          value: `${prix.toLocaleString("fr-FR")} € TTC`,
          detail: sansCommission ? "Réglé directement par le client. Aucune commission DealBus sur cette mission." : "Réglé directement par le client, sans intermédiaire",
        },
        cta: { label: "Voir ma mission", url: `${process.env.NEXT_PUBLIC_SITE_URL}/pro` },
        note: "Après la prestation, pensez à déclarer la mission terminée : c'est ce qui permet au client de vous laisser un avis et fait progresser votre profil.",
      }),
    });
  } catch {
    // l'email ne doit jamais bloquer la sélection
  }
}

// Retenir une offre de devis. Avec `frais`, le client a payé les frais de service :
// la commission du transporteur est nulle.
export async function confirmerOffre(admin: Admin, offreId: string, clientId: string, frais?: FraisClient): Promise<Resultat> {
  const { data: offre } = await admin
    .from("offres")
    .select("*, demande:demandes(id, client_id, statut, mode, depart_adresse, arrivee_adresse)")
    .eq("id", offreId)
    .single();
  const d = (offre as any)?.demande;
  if (!offre || !d) return { ok: false, error: "Offre introuvable", status: 404 };
  if (d.client_id !== clientId) return { ok: false, error: "Accès refusé", status: 403 };
  if (d.statut !== "ouverte") return { ok: false, error: "Demande déjà clôturée", status: 409 };

  const prix = Number(offre.prix_ttc);
  const taux = frais ? 0 : commissionTaux(prix, "devis");

  const { error: mErr } = await admin.from("missions").insert({
    demande_id: d.id,
    client_id: d.client_id,
    transporteur_id: offre.transporteur_id,
    prix_final: prix,
    source: "devis",
    commission_taux: taux,
    commission_montant: Math.round(prix * taux) / 100,
    ...(frais ? { frais_client_ttc: frais.fraisTtc, frais_paiement_id: frais.paiementId } : {}),
  });
  if (mErr) return { ok: false, error: mErr.message, status: 500 };

  await Promise.all([
    admin.from("offres").update({ statut: "retenue" }).eq("id", offre.id),
    admin.from("offres").update({ statut: "non_retenue" }).eq("demande_id", d.id).neq("id", offre.id),
    admin.from("demandes").update({ statut: "confirmee" }).eq("id", d.id),
  ]);

  await envoyerPushAdmins({ titre: "Réservation confirmée", corps: `${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : ${eurosPush(prix)}, commission ${eurosPush(Math.round(prix * taux) / 100)}.`, lien: `/app/admin/demandes/${d.id}` });
  await notifierTransporteur(admin, offre.transporteur_id, clientId, `${d.depart_adresse} → ${d.arrivee_adresse}`, prix, !!frais);
  // Les transporteurs dont l'offre n'est pas retenue sont prévenus
  try {
    const { data: autres } = await admin.from("offres").select("transporteur_id").eq("demande_id", d.id).neq("id", offre.id);
    await envoyerPush((autres ?? []).map((o: any) => o.transporteur_id), { titre: "Offre non retenue", corps: `${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : le client a choisi une autre offre.`, lien: "/app/pro/offres" });
  } catch { /* jamais bloquant */ }

  return { ok: true, demandeId: d.id };
}

// Confirmer la réservation d'un retour à vide : mission, clôture des autres demandes, e-mail au client.
export async function confirmerRetour(admin: Admin, reservationId: string, frais?: FraisClient): Promise<Resultat> {
  const { data: resa } = await admin.from("reservations_retour").select("*, retour:retours_vide(*)").eq("id", reservationId).single();
  const retour = (resa as any)?.retour;
  if (!resa || !retour) return { ok: false, error: "Réservation introuvable", status: 404 };
  if (resa.statut === "validee") return { ok: true };
  if (retour.statut === "confirme") return { ok: false, error: "Ce trajet est déjà réservé", status: 409 };

  const prix = Number(retour.prix_fixe);
  const taux = frais ? 0 : commissionTaux(prix, "retour_vide");

  const { error: mErr } = await admin.from("missions").insert({
    retour_id: retour.id,
    transporteur_id: retour.transporteur_id,
    client_id: resa.client_id,
    prix_final: prix,
    source: "retour_vide",
    commission_taux: taux,
    commission_montant: Math.round(prix * taux) / 100,
    ...(frais ? { frais_client_ttc: frais.fraisTtc, frais_paiement_id: frais.paiementId } : {}),
  });
  if (mErr) return { ok: false, error: mErr.message, status: 500 };

  await Promise.all([
    admin.from("reservations_retour").update({ statut: "validee" }).eq("id", resa.id),
    admin.from("reservations_retour").update({ statut: "refusee" }).eq("retour_id", retour.id).neq("id", resa.id).in("statut", ["en_attente", "a_payer"]),
    admin.from("retours_vide").update({ statut: "confirme" }).eq("id", retour.id),
  ]);
  await envoyerPushAdmins({ titre: "Retour à vide réservé", corps: `${trajetCourt(retour.depart_adresse, retour.arrivee_adresse)} : ${eurosPush(prix)}, commission ${eurosPush(Math.round(prix * taux) / 100)}.`, lien: "/app/admin/missions" });

  await envoyerPush([resa.client_id], { titre: "Votre trajet est confirmé", corps: `${trajetCourt(retour.depart_adresse, retour.arrivee_adresse)} : le transporteur a accepté. Ses coordonnées sont affichées.`, lien: "/app/retours" });

  // E-mail au client : réservation confirmée et contact du transporteur
  if (process.env.RESEND_API_KEY) {
    try {
      const [{ data: clientUser }, { data: tProfile }, { data: tFiche }] = await Promise.all([
        admin.auth.admin.getUserById(resa.client_id),
        admin.from("profiles").select("nom, telephone, email").eq("id", retour.transporteur_id).single(),
        admin.from("transporteurs").select("raison_sociale").eq("id", retour.transporteur_id).single(),
      ]);
      const email = clientUser?.user?.email;
      if (email) {
        const jour = new Date(retour.date_dispo).toLocaleDateString("fr-FR");
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: NOTIF_FROM,
          replyTo: REPLY_TO,
          to: email,
          subject: "✅ Votre trajet retour est confirmé",
          text: `Réservation confirmée : ${retour.depart_adresse} → ${retour.arrivee_adresse} le ${jour}, ${prix.toLocaleString("fr-FR")} € TTC à régler au transporteur.`,
          html: emailHtml({
            titre: "Votre trajet retour est confirmé ✅",
            paragraphes: [
              `Votre réservation sur le trajet <strong>${retour.depart_adresse} → ${retour.arrivee_adresse}</strong>, le ${jour}, est confirmée.`,
              ...(resa.prise_en_charge || resa.depose ? [[resa.prise_en_charge ? `<strong>Prise en charge :</strong> ${resa.prise_en_charge}` : "", resa.depose ? `<strong>Dépose :</strong> ${resa.depose}` : ""].filter(Boolean).join("<br/>")] : []),
              `<strong>Votre transporteur :</strong> ${tFiche?.raison_sociale ?? ""}<br/>${tProfile?.nom ?? ""}${tProfile?.telephone ? ` · ${tProfile.telephone}` : ""}${tProfile?.email ? ` · ${tProfile.email}` : ""}`,
            ],
            highlight: {
              label: "Prix fixe pour l'autocar entier",
              value: `${prix.toLocaleString("fr-FR")} € TTC`,
              detail: frais ? "À régler au transporteur. Vos frais de service DealBus sont déjà payés." : "Vous payez le transporteur directement, DealBus ne prélève rien côté client",
            },
            note: "Un imprévu ? Contactez directement votre transporteur, puis signalez toute annulation sur la plateforme.",
          }),
        });
      }
    } catch { /* jamais bloquant */ }
  }
  return { ok: true };
}
