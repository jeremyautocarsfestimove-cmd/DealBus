import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { envoyer, echap, url } from "@/lib/annulations";
import { emailHtml } from "@/lib/email";
import { envoyerPush, trajetCourt } from "@/lib/push";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";
import { aujourdhuiParis, estReponse, euros, offresEnAttente, resumeReponse, verifierReponse } from "@/lib/reponse-client";

export const maxDuration = 60;

/* eslint-disable @typescript-eslint/no-explicit-any */

// Réponse d'un client à la relance, depuis le lien signé du mail (sans connexion).
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!verifierReponse(b.d, b.k)) return NextResponse.json({ error: "Ce lien n'est plus valable." }, { status: 403 });
  if (!estReponse(b.reponse) || b.reponse === "choisir") return NextResponse.json({ error: "Choisissez une réponse." }, { status: 400 });
  const reponse = b.reponse;

  const admin = createAdminClient();
  const { data } = await admin.from("demandes").select("*").eq("id", b.d).maybeSingle();
  const d = data as any;
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (d.statut !== "ouverte") return NextResponse.json({ error: "Cette demande est déjà close." }, { status: 409 });

  const commentaire = String(b.commentaire ?? "").trim().slice(0, 500) || null;
  let budget: number | null = null;
  let rappel_le: string | null = null;
  if (reponse === "trop_cher") {
    budget = Math.round(Number(b.budget));
    if (!Number.isFinite(budget) || budget < 50 || budget > 200000) return NextResponse.json({ error: "Indiquez votre budget en euros." }, { status: 400 });
  }
  if (reponse === "attend_accord") {
    rappel_le = String(b.rappel_le ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rappel_le) || Number.isNaN(Date.parse(rappel_le)) || rappel_le <= aujourdhuiParis() || rappel_le >= String(d.date_aller)) {
      return NextResponse.json({ error: "Choisissez une date entre demain et la veille du départ." }, { status: 400 });
    }
  }

  const prix = await offresEnAttente(admin, d.id);
  const dansLeBudget = budget !== null && prix.length > 0 && prix[0] <= budget;

  // Aperçu depuis l'admin : tout est vérifié, rien n'est enregistré ni envoyé.
  if (b.apercu === true) return NextResponse.json({ ok: true, dansLeBudget, prixMin: prix[0] ?? null });

  const { data: recentes } = await admin.from("relance_reponses").select("reponse, budget, created_at, transporteurs_prevenus")
    .eq("demande_id", d.id).gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
  const R = (recentes ?? []) as any[];
  if (R.filter((r) => Date.parse(r.created_at) > Date.now() - 86400000).length >= 5) {
    return NextResponse.json({ error: "Vous avez déjà répondu plusieurs fois aujourd'hui. Écrivez-nous à contact@dealbus.fr." }, { status: 429 });
  }

  const { data: ligne, error } = await admin.from("relance_reponses")
    .insert({ demande_id: d.id, reponse, budget, rappel_le, commentaire }).select("id").single();
  if (error || !ligne) return NextResponse.json({ error: "Votre réponse n'a pas pu être enregistrée. Réessayez." }, { status: 500 });

  // Trop cher : on prévient les transporteurs de la zone qui n'ont pas encore fait d'offre.
  // Les transporteurs qui ont déjà fait une offre ne sont pas sollicités ici : le client peut leur proposer son prix depuis leur offre.
  // Une seule fois par semaine et par demande.
  let prevenus = 0;
  if (reponse === "trop_cher" && budget !== null && !dansLeBudget && !R.some((r) => r.transporteurs_prevenus > 0)) {
    prevenus = await prevenirTransporteurs(admin, d, budget);
    if (prevenus) await admin.from("relance_reponses").update({ transporteurs_prevenus: prevenus }).eq("id", ligne.id);
  }

  // Trouvé ailleurs : demande d'annulation motivée, validée par DealBus comme les autres.
  if (reponse === "trouve_ailleurs" && !(d.annulation_demandee_at && !d.annulation_decision)) {
    await admin.from("demandes").update({
      annulation_motif: `A trouvé un transport ailleurs${commentaire ? ` : ${commentaire}` : ""}`,
      annulation_demandee_at: new Date().toISOString(), annulation_decision: null, annulation_decidee_at: null,
    }).eq("id", d.id);
  }

  const { data: admins } = await admin.from("profiles").select("email").eq("role", "admin").not("email", "is", null);
  await envoyer((admins ?? []).map((a: any) => a.email).filter(Boolean),
    `Réponse client, demande #${d.numero}`, "Un client a répondu à la relance",
    [`<strong>#${d.numero} ${echap(d.depart_adresse)} → ${echap(d.arrivee_adresse)}</strong>`,
     echap(resumeReponse({ reponse, budget, rappel_le, commentaire, transporteurs_prevenus: prevenus }))],
    reponse === "trouve_ailleurs"
      ? { label: "Valider la clôture", url: url("/admin/litiges") }
      : { label: "Voir la demande", url: url(`/admin/demandes/${d.id}`) });

  return NextResponse.json({ ok: true, dansLeBudget, prixMin: prix[0] ?? null });
}

async function prevenirTransporteurs(admin: ReturnType<typeof createAdminClient>, d: any, budget: number): Promise<number> {
  if (!d.depart_departement || !process.env.RESEND_API_KEY) return 0;
  const [{ data: zones }, { data: deja }] = await Promise.all([
    admin.from("transporteur_zones").select("transporteur_id, transporteur:transporteurs!inner(statut)")
      .eq("departement", d.depart_departement).eq("transporteur.statut", "valide"),
    admin.from("offres").select("transporteur_id").eq("demande_id", d.id),
  ]);
  const exclus = new Set((deja ?? []).map((o: any) => o.transporteur_id));
  const ids = Array.from(new Set((zones ?? []).map((z: any) => z.transporteur_id))).filter((id) => !exclus.has(id));
  if (!ids.length) return 0;
  await envoyerPush(ids as string[], { titre: `Budget du client : ${euros(budget)}`, corps: `${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : les offres reçues dépassent son budget. Pouvez-vous faire ce trajet à ce prix ?`, lien: `/app/pro/offre/${d.id}` });
  const { data: profils } = await admin.from("profiles").select("email").in("id", ids).not("email", "is", null);
  const emails = Array.from(new Set((profils ?? []).map((p: any) => p.email))).filter(Boolean).slice(0, 100) as string[];
  if (!emails.length) return 0;

  const trajet = `${d.depart_adresse} → ${d.arrivee_adresse}`;
  const lien = url(`/pro/leads/${d.id}`);
  const date = new Date(`${d.date_aller}T12:00:00`).toLocaleDateString("fr-FR");
  const html = emailHtml({
    titre: "Un client a précisé son budget",
    paragraphes: [`<strong>${echap(trajet)}</strong><br/>${date} · ${d.passagers} passagers`,
      "Les offres reçues dépassent son budget. Si vous pouvez faire ce trajet à ce prix, envoyez-lui la vôtre."],
    highlight: { label: "Budget du client", value: `${euros(budget)} TTC` },
    cta: { label: "Voir la demande et répondre", url: lien },
    note: "Une seule offre par transporteur, ferme. La commission n'est due que si le client vous choisit.",
  });
  const { error } = await new Resend(process.env.RESEND_API_KEY).batch.send(emails.map((to) => ({
    from: NOTIF_FROM, replyTo: REPLY_TO, to,
    subject: `Budget client ${euros(budget)} : ${trajet}`,
    text: `Un client a précisé son budget : ${euros(budget)} TTC.\n${trajet}, ${date}, ${d.passagers} passagers.\n\nVoir la demande et répondre : ${lien}`,
    html,
  })));
  return error ? 0 : emails.length;
}
