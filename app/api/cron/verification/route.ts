import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailHtml } from "@/lib/email";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";
import { envoyerPush, envoyerPushAdmins, eurosPush, trajetCourt } from "@/lib/push";
import { aujourdhuiParis, envoyerRelanceClient } from "@/lib/reponse-client";
import { expirerContreOffres } from "@/lib/contre-offre";
import { prevenirClientSansSuite } from "@/lib/contre-offre-serveur";

export const maxDuration = 60;

// Cron quotidien (vercel.json) : pour chaque mission ANNULÉE dont la date de
// trajet est passée, on demande au client si le trajet a réellement eu lieu.
// Déclarations divergentes = signal fort de contournement de commission.

function sign(missionId: string): string {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update(missionId).digest("hex").slice(0, 32);
}

// Alertes quotidiennes de l'appli, côté administration : demandes restées 48 h sans offre
// et factures impayées depuis 15 jours. Chacune n'est signalée qu'une fois, le jour où elle franchit le seuil.
async function alertesAdmin() {
  try {
    const admin = createAdminClient();
    const il = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
    const { data: D } = await admin.from("demandes").select("id, numero, offres(id)").eq("statut", "ouverte").eq("notification_envoyee", true).gte("created_at", il(72)).lt("created_at", il(48)).gte("date_aller", new Date().toISOString().slice(0, 10));
    const sans = ((D ?? []) as unknown as { id: string; numero: number; offres: unknown[] | null }[]).filter((d) => !d.offres?.length);
    if (sans.length) await envoyerPushAdmins({ titre: sans.length > 1 ? `${sans.length} demandes sans offre depuis 48 h` : "Demande sans offre depuis 48 h", corps: `${sans.map((d) => `n° ${d.numero}`).join(", ")} : pensez à relancer les transporteurs.`, lien: sans.length === 1 ? `/app/admin/demandes/${sans[0].id}` : "/app/admin/demandes" });
    const { data: F } = await admin.from("factures").select("id").eq("statut", "emise").gte("emise_le", il(16 * 24)).lt("emise_le", il(15 * 24));
    if (F?.length) await envoyerPushAdmins({ titre: F.length > 1 ? `${F.length} factures en retard` : "Facture en retard", corps: "Émise depuis 15 jours et toujours impayée.", lien: "/app/admin/facturation" });
  } catch { /* jamais bloquant */ }
}


// Rappels quotidiens de l'appli pour les clients et les transporteurs. Chaque rappel tombe une seule fois,
// le jour où la date franchit le seuil (la tâche tourne une fois par jour).
/* eslint-disable @typescript-eslint/no-explicit-any */
async function rappelsAppli() {
  try {
    const admin = createAdminClient();
    const jourDans = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
    const court = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

    // 1. Offre en attente dont la validité se termine dans 2 jours
    const { data: O } = await admin.from("offres")
      .select("id, prix_ttc, created_at, validite_jours, demande:demandes!inner(id, client_id, statut, depart_adresse, arrivee_adresse)")
      .in("statut", ["envoyee", "consultee"]).not("validite_jours", "is", null).eq("demande.statut", "ouverte").limit(500);
    const cible = jourDans(2);
    for (const o of (O ?? []) as any[]) {
      const fin = new Date(new Date(o.created_at).getTime() + Number(o.validite_jours) * 86400000).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
      if (fin !== cible) continue;
      await envoyerPush([o.demande.client_id], { titre: "Une offre expire dans 2 jours", corps: `${trajetCourt(o.demande.depart_adresse, o.demande.arrivee_adresse)} : l'offre à ${eurosPush(Number(o.prix_ttc))} est valable jusqu'au ${court(fin)}.`, lien: `/app/demandes/${o.demande.id}` });
    }

    // 2. Départ dans 2 jours : le client et le transporteur
    const { data: M } = await admin.from("missions")
      .select("id, client_id, transporteur_id, demande:demandes!inner(id, depart_adresse, arrivee_adresse, date_aller, heure_aller)")
      .eq("statut", "a_venir").eq("demande.date_aller", cible).limit(200);
    for (const m of (M ?? []) as any[]) {
      const trajet = trajetCourt(m.demande.depart_adresse, m.demande.arrivee_adresse);
      const h = m.demande.heure_aller ? ` à ${String(m.demande.heure_aller).slice(0, 5).replace(":", " h ")}` : "";
      await envoyerPush([m.client_id ?? null], { titre: "Votre départ est dans 2 jours", corps: `${trajet}, le ${court(cible)}${h}. Un dernier point à voir avec votre transporteur ?`, lien: `/app/demandes/${m.demande.id}` });
      await envoyerPush([m.transporteur_id], { titre: "Mission dans 2 jours", corps: `${trajet}, le ${court(cible)}${h}.`, lien: `/app/pro/missions/${m.id}` });
    }

    // 3. Trajet déclaré terminé depuis hier : le client est invité à donner son avis
    const { data: T } = await admin.from("missions")
      .select("id, client_id, avis(id), demande:demandes(id, depart_adresse, arrivee_adresse)")
      .eq("statut", "terminee_declaree").gte("terminee_declaree_at", new Date(Date.now() - 24 * 3600000).toISOString()).limit(200);
    for (const m of (T ?? []) as any[]) {
      const deja = Array.isArray(m.avis) ? m.avis.length : m.avis;
      if (deja || !m.demande || !m.client_id) continue;
      await envoyerPush([m.client_id], { titre: "Comment s'est passé votre trajet ?", corps: `${trajetCourt(m.demande.depart_adresse, m.demande.arrivee_adresse)} : votre avis aide les prochains groupes à choisir.`, lien: `/app/demandes/${m.demande.id}/gerer` });
    }
  } catch { /* jamais bloquant */ }
}

export async function GET(req: Request) {
  // Protection : Vercel Cron envoie Authorization: Bearer CRON_SECRET
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  await alertesAdmin();
  await rappelsAppli();
  try { for (const tombee of await expirerContreOffres(createAdminClient())) await prevenirClientSansSuite(createAdminClient(), tombee, "silence"); } catch { /* jamais bloquant */ }
  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ ok: true, sent: 0, note: "RESEND_API_KEY absent" });
  }

  const admin = createAdminClient();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const site = process.env.NEXT_PUBLIC_SITE_URL;

  // Demandes ouvertes dont la date de départ est passée → expirées (archives),
  // offres en attente → non retenues.
  const veille = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
  const { data: perimees } = await admin.from("demandes").select("id")
    .eq("statut", "ouverte").lte("date_aller", veille);
  if (perimees?.length) {
    const ids = perimees.map((d) => d.id);
    await admin.from("demandes").update({ statut: "expiree" }).in("id", ids);
    await admin.from("offres").update({ statut: "non_retenue" }).in("demande_id", ids).in("statut", ["envoyee", "consultee"]);
  }

  // Clients qui attendaient un accord : on revient vers eux à la date qu'ils ont choisie,
  // sauf s'ils ont donné une autre réponse depuis.
  let rappels = 0;
  const { data: dus } = await admin.from("relance_reponses").select("id, demande_id, created_at")
    .eq("reponse", "attend_accord").is("rappel_envoye_le", null).lte("rappel_le", aujourdhuiParis()).limit(40);
  for (const r of dus ?? []) {
    const { count: depuis } = await admin.from("relance_reponses").select("id", { count: "exact", head: true })
      .eq("demande_id", r.demande_id).gt("created_at", r.created_at);
    if (!depuis) {
      const envoi = await envoyerRelanceClient(admin, r.demande_id);
      if ("erreur" in envoi && envoi.code >= 500) continue; // panne d'envoi : nouvel essai demain
      if (!("erreur" in envoi)) rappels++;
    }
    await admin.from("relance_reponses").update({ rappel_envoye_le: new Date().toISOString() }).eq("id", r.id);
  }

  const { data: missions } = await admin
    .from("missions")
    .select("id, demande:demandes(client_id, depart_adresse, arrivee_adresse, date_aller)")
    .eq("statut", "annulee")
    .eq("verification_envoyee", false);

  let sent = 0;
  /* eslint-disable @typescript-eslint/no-explicit-any */
  for (const m of (missions ?? []) as any[]) {
    const d = m.demande;
    if (!d?.date_aller || new Date(d.date_aller) > new Date()) continue; // date pas encore passée

    const { data: authUser } = await admin.auth.admin.getUserById(d.client_id);
    const email = authUser?.user?.email;
    if (!email) continue;

    const token = sign(m.id);
    const base = `${site}/api/verifications?mission=${m.id}&token=${token}&reponse=`;

    try {
      await resend.emails.send({
        from: NOTIF_FROM,
        replyTo: REPLY_TO,
        to: email,
        subject: "Votre trajet a-t-il finalement eu lieu ?",
        text: `Votre trajet ${d.depart_adresse} → ${d.arrivee_adresse} du ${new Date(d.date_aller).toLocaleDateString("fr-FR")} a été déclaré annulé. Annulé : ${base}bien_annule — A eu lieu : ${base}a_eu_lieu`,
        html: emailHtml({
          titre: "Un dernier mot sur votre trajet",
          paragraphes: [
            `Votre trajet <strong>${d.depart_adresse} → ${d.arrivee_adresse}</strong> du ${new Date(d.date_aller).toLocaleDateString("fr-FR")} a été déclaré <strong>annulé</strong>.`,
            `Pour la fiabilité du service, pouvez-vous nous confirmer ce qui s'est passé ? Un simple clic suffit :`,
            `<a href="${base}bien_annule" style="color:#146C43;font-weight:700;">→ Le trajet a bien été annulé</a><br/><br/><a href="${base}a_eu_lieu" style="color:#A85D00;font-weight:700;">→ Le trajet a eu lieu malgré tout</a>`,
          ],
          note: "Votre réponse reste confidentielle et nous aide à garantir des règles identiques pour tous.",
        }),
      });
      await admin.from("missions").update({ verification_envoyee: true }).eq("id", m.id);
      sent++;
    } catch {
      // on retentera au prochain passage du cron
    }
  }

  // ---------- Expiration automatique ----------
  // Demandes ouvertes dont la date de départ est passée → expirées
  const hier = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
  const { data: expDemandes } = await admin
    .from("demandes")
    .update({ statut: "expiree" })
    .eq("statut", "ouverte")
    .lt("date_aller", hier)
    .select("id");
  // Retours à vide dont la date est passée → expirés
  const { data: expRetours } = await admin
    .from("retours_vide")
    .update({ statut: "expire" })
    .in("statut", ["publie", "demande_recue"])
    .lt("date_dispo", hier)
    .select("id");

  return NextResponse.json({ ok: true, sent, rappels });
}