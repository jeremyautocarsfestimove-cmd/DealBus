import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { FEATURES } from "@/lib/features";
import { contexteTransporteur } from "@/lib/pro";
import { commissionBourse, phraseCommission } from "@/lib/bourse";
import { envoyerPush, envoyerPushAdmins, eurosPush, trajetCourt } from "@/lib/push";
import { MOTIF_MIN } from "@/lib/motifs";
import { departementDepuisAdresse } from "@/lib/departement";
import { emailHtml } from "@/lib/email";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Transporteur validé, sinon une réponse d'erreur prête à renvoyer
async function valide() {
  if (!FEATURES.bourse) return { erreur: NextResponse.json({ error: "Indisponible." }, { status: 404 }) };
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") return { erreur: NextResponse.json({ error: "Réservé aux transporteurs validés." }, { status: 403 }) };
  return { ctx };
}

const estDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Publier une mission à confier à un confrère
export async function POST(req: Request) {
  const a = await valide();
  if (a.erreur) return a.erreur;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const depart = String(b.depart ?? "").trim(), arrivee = String(b.arrivee ?? "").trim();
  const places = Number(b.places), prix = Number(b.prix_ht), nb = Number(b.nb_vehicules || 1);
  const type = String(b.type ?? "");
  if (!["transfert", "journee", "sejour"].includes(type) || depart.length < 2 || arrivee.length < 2 || !estDate(b.date)
    || !Number.isInteger(places) || places < 1 || !(prix > 0) || !Number.isInteger(nb) || nb < 1) {
    return NextResponse.json({ error: "Type, trajet, date, places et prix sont requis." }, { status: 400 });
  }
  if (b.date < new Date().toISOString().slice(0, 10)) return NextResponse.json({ error: "La date de la mission est passée." }, { status: 400 });

  const admin = createAdminClient();
  const { data: creee, error } = await admin.from("missions_confreres").insert({
    auteur_id: a.ctx.user.id,
    type, depart_adresse: depart, arrivee_adresse: arrivee,
    depart_departement: String(b.depart_dept ?? "").trim() || (await departementDepuisAdresse(depart)) || null,
    date_mission: b.date,
    heure: typeof b.heure === "string" && /^\d{2}:\d{2}/.test(b.heure) ? b.heure : null,
    places, nb_vehicules: nb, prix_ht: prix,
    precisions: String(b.precisions ?? "").trim().slice(0, 1000) || null,
  }).select("*").single();
  if (error || !creee) return NextResponse.json({ error: "La mission n'a pas pu être publiée." }, { status: 500 });

  // Les confrères validés qui couvrent le département de départ sont prévenus (notification et e-mail)
  try {
    const m = creee as any;
    if (m.depart_departement) {
      const { data: zones } = await admin.from("transporteur_zones")
        .select("transporteur_id, transporteur:transporteurs!inner(statut, profile:profiles!inner(email))")
        .eq("departement", m.depart_departement).eq("transporteur.statut", "valide").neq("transporteur_id", a.ctx.user.id);
      const cibles = new Map<string, string>();
      for (const z of (zones ?? []) as any[]) if (z.transporteur?.profile?.email) cibles.set(z.transporteur_id, z.transporteur.profile.email);
      const trajet = `${m.depart_adresse} → ${m.arrivee_adresse}`;
      const jour = new Date(m.date_mission).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
      const prixHt = `${Number(m.prix_ht).toLocaleString("fr-FR")} € HT`;
      await envoyerPush([...cibles.keys()], { titre: "Mission d'un confrère dans votre zone", corps: `${trajetCourt(m.depart_adresse, m.arrivee_adresse)}, le ${jour} : ${prixHt}.`, lien: "/app/pro/bourse" });
      if (process.env.RESEND_API_KEY && cibles.size) {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://dealbus.fr";
        await Promise.allSettled([...cibles.values()].map((to) => resend.emails.send({
          from: NOTIF_FROM, replyTo: REPLY_TO, to,
          subject: `Mission à reprendre : ${trajet}`,
          text: `Un confrère confie une mission au départ de votre zone : ${trajet}, le ${jour}, ${m.places} places, ${prixHt}. Le premier qui la reprend l'obtient : ${site}/pro/bourse`,
          html: emailHtml({
            titre: "Un confrère confie une mission dans votre zone",
            paragraphes: [`<strong>${trajet}</strong>, le ${jour}${m.heure ? ` à ${String(m.heure).slice(0, 5).replace(":", " h ")}` : ""}, ${m.places} places${Number(m.nb_vehicules) > 1 ? `, ${m.nb_vehicules} véhicules` : ""}.`, "Le premier confrère qui la reprend l'obtient. Vous recevez alors les coordonnées de son auteur."],
            highlight: { label: "Prix proposé", value: prixHt, detail: phraseCommission(Number(m.prix_ht)) },
            cta: { label: "Voir la mission", url: `${site}/pro/bourse` },
          }),
        })));
      }
    }
  } catch { /* jamais bloquant */ }
  return NextResponse.json({ ok: true });
}

// Reprendre la mission d'un confrère, ou retirer une de ses propres missions
export async function PATCH(req: Request) {
  const a = await valide();
  if (a.erreur) return a.erreur;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof b.id === "string" ? b.id : "", action = String(b.action ?? "");
  if (!id || !["reprendre", "retirer", "modifier", "supprimer"].includes(action)) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const admin = createAdminClient();
  const moi = a.ctx.user.id;

  // Modifier sa mission : seulement tant qu'aucun confrère ne l'a reprise
  if (action === "modifier") {
    const depart = String(b.depart ?? "").trim(), arrivee = String(b.arrivee ?? "").trim();
    const places = Number(b.places), prix = Number(b.prix_ht), nb = Number(b.nb_vehicules || 1), type = String(b.type ?? "");
    if (!["transfert", "journee", "sejour"].includes(type) || depart.length < 2 || arrivee.length < 2 || !estDate(b.date)
      || !Number.isInteger(places) || places < 1 || !(prix > 0) || !Number.isInteger(nb) || nb < 1) {
      return NextResponse.json({ error: "Type, trajet, date, places et prix sont requis." }, { status: 400 });
    }
    if (b.date < new Date().toISOString().slice(0, 10)) return NextResponse.json({ error: "La date de la mission est passée." }, { status: 400 });
    const { data } = await admin.from("missions_confreres").update({
      type, depart_adresse: depart, arrivee_adresse: arrivee,
      depart_departement: String(b.depart_dept ?? "").trim() || (await departementDepuisAdresse(depart)) || null,
      date_mission: b.date, heure: typeof b.heure === "string" && /^\d{2}:\d{2}/.test(b.heure) ? b.heure : null,
      places, nb_vehicules: nb, prix_ht: prix, precisions: String(b.precisions ?? "").trim().slice(0, 1000) || null,
    }).eq("id", id).eq("auteur_id", moi).eq("statut", "publiee").select("id");
    if (!data?.length) return NextResponse.json({ error: "Un confrère a déjà repris cette mission : elle ne peut plus être modifiée." }, { status: 409 });
    return NextResponse.json({ ok: true });
  }

  // Supprimer sa mission, à tout moment, avec un motif. Le confrère qui l'avait reprise est prévenu.
  if (action === "supprimer") {
    const motif = String(b.motif ?? "").trim().slice(0, 500);
    if (motif.length < MOTIF_MIN) return NextResponse.json({ error: "Choisissez un motif." }, { status: 400 });
    const { data } = await admin.from("missions_confreres").update({ statut: "annulee", annulation_motif: motif, annulee_at: new Date().toISOString() })
      .eq("id", id).eq("auteur_id", moi).in("statut", ["publiee", "reprise"]).select("*");
    const m = data?.[0] as any;
    if (!m) return NextResponse.json({ error: "Cette mission ne peut plus être supprimée." }, { status: 409 });
    if (m.repreneur_id) {
      const trajet = trajetCourt(m.depart_adresse, m.arrivee_adresse);
      await envoyerPush([m.repreneur_id], { titre: "Mission annulée par le confrère", corps: `${trajet} : la mission que vous aviez reprise est annulée. Motif : ${motif.slice(0, 90)}`, lien: "/app/pro/bourse?vue=miennes" });
      await envoyerPushAdmins({ titre: "Mission entre confrères annulée", corps: `${trajet}, déjà reprise : annulée par son auteur.${m.facture_id ? " Commission déjà facturée, avoir à prévoir." : ""} Motif : ${motif.slice(0, 90)}`, lien: "/app/admin/facturation" });
      if (process.env.RESEND_API_KEY) {
        try {
          const { data: u } = await admin.auth.admin.getUserById(m.repreneur_id);
          const jour = new Date(m.date_mission).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
          if (u?.user?.email) await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: NOTIF_FROM, replyTo: REPLY_TO, to: u.user.email,
            subject: `Mission annulée : ${m.depart_adresse} → ${m.arrivee_adresse}`,
            text: `Le confrère a annulé la mission ${m.depart_adresse} → ${m.arrivee_adresse} du ${jour}. Motif : ${motif}. ${m.facture_id ? "DealBus revient vers vous pour la commission déjà facturée." : "Aucune commission DealBus n'est due."}`,
            html: emailHtml({
              titre: "Le confrère a annulé la mission",
              paragraphes: [`La mission <strong>${m.depart_adresse} → ${m.arrivee_adresse}</strong> du ${jour}, que vous aviez reprise, est annulée par son auteur.`, `<strong>Motif :</strong> ${motif.replace(/</g, "&lt;")}`, m.facture_id ? "DealBus revient vers vous pour la commission déjà facturée." : "Aucune commission DealBus n'est due pour cette mission."],
              cta: { label: "Ouvrir la bourse", url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://dealbus.fr"}/pro/bourse` },
            }),
          });
        } catch { /* jamais bloquant */ }
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "retirer") {
    const { data } = await admin.from("missions_confreres").update({ statut: "annulee" }).eq("id", id).eq("auteur_id", moi).eq("statut", "publiee").select("id");
    if (!data?.length) return NextResponse.json({ error: "Cette mission ne peut plus être retirée." }, { status: 409 });
    return NextResponse.json({ ok: true });
  }

  // Commission du repreneur, au barème d'un transport classique, figée au moment de la reprise
  const { data: avant } = await admin.from("missions_confreres").select("prix_ht").eq("id", id).eq("statut", "publiee").maybeSingle();
  if (!avant) return NextResponse.json({ error: "Cette mission vient d'être reprise par un autre confrère." }, { status: 409 });
  const com = commissionBourse(Number(avant.prix_ht));

  // Reprise : la mise à jour ne passe que si la mission est encore publiée, donc un seul confrère l'obtient
  const { data: prise } = await admin.from("missions_confreres")
    .update({ statut: "reprise", repreneur_id: moi, reprise_at: new Date().toISOString(), commission_taux: com.taux, commission_montant: com.montant })
    .eq("id", id).eq("statut", "publiee").neq("auteur_id", moi).eq("prix_ht", avant.prix_ht).select("*");
  const m = prise?.[0] as any;
  if (!m) return NextResponse.json({ error: "Cette mission vient d'être reprise par un autre confrère." }, { status: 409 });
  await envoyerPush([m.auteur_id], { titre: "Votre mission est reprise", corps: `${trajetCourt(m.depart_adresse, m.arrivee_adresse)} : un confrère la reprend. Ses coordonnées sont dans la bourse.`, lien: "/app/pro/bourse?vue=miennes" });
  await envoyerPushAdmins({ titre: "Mission reprise entre confrères", corps: `${trajetCourt(m.depart_adresse, m.arrivee_adresse)} : ${eurosPush(com.prixTtc)}, commission ${eurosPush(com.montant)}.`, lien: "/app/admin/facturation" });

  // E-mails croisés : chacun reçoit les coordonnées de l'autre
  if (process.env.RESEND_API_KEY) {
    try {
      const fiche = async (tid: string) => {
        const [{ data: t }, { data: p }, { data: u }] = await Promise.all([
          admin.from("transporteurs").select("raison_sociale").eq("id", tid).single(),
          admin.from("profiles").select("nom, telephone, email").eq("id", tid).single(),
          admin.auth.admin.getUserById(tid),
        ]);
        return { raison: t?.raison_sociale ?? "Confrère", nom: p?.nom ?? "", tel: p?.telephone ?? "", mail: p?.email ?? u?.user?.email ?? "", compte: u?.user?.email ?? "" };
      };
      const [auteur, repreneur] = await Promise.all([fiche(m.auteur_id), fiche(moi)]);
      const trajet = `${m.depart_adresse} → ${m.arrivee_adresse}`;
      const jour = new Date(m.date_mission).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
      const prix = `${Number(m.prix_ht).toLocaleString("fr-FR")} € HT`;
      const coord = (x: typeof auteur) => `<strong>${x.raison}</strong><br/>${[x.nom, x.tel, x.mail].filter(Boolean).join(" · ")}`;
      const resend = new Resend(process.env.RESEND_API_KEY);
      const commission = `Commission DealBus de ${com.taux} % du prix TTC, soit ${com.montant.toLocaleString("fr-FR")} € TTC, facturée 30 jours avant le départ (CGU, article 12).`;
      const envoi = (to: string, titre: string, intro: string, autre: typeof auteur, repreneurLit = false) => to ? resend.emails.send({
        from: NOTIF_FROM, replyTo: REPLY_TO, to,
        subject: `${titre} : ${trajet}`,
        text: `${intro} ${trajet}, le ${jour}, ${prix}. Contact : ${autre.raison} ${autre.tel} ${autre.mail}${repreneurLit ? `. ${commission}` : ""}`,
        html: emailHtml({
          titre,
          paragraphes: [`${intro} <strong>${trajet}</strong>, le ${jour}.`, `Votre interlocuteur :<br/>${coord(autre)}`, ...(repreneurLit ? [commission] : [])],
          highlight: { label: "Prix proposé", value: prix, detail: "La suite se traite directement entre vous" },
          cta: { label: "Ouvrir la bourse", url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://dealbus.fr"}/pro/bourse` },
        }),
      }) : null;
      await Promise.all([
        envoi(auteur.compte, "Votre mission a été reprise", "Un confrère reprend votre mission", repreneur),
        envoi(repreneur.compte, "Vous avez repris une mission", "Vous reprenez la mission", auteur, true),
      ]);
    } catch { /* jamais bloquant */ }
  }
  return NextResponse.json({ ok: true });
}
