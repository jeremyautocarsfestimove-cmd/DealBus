import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { envoyerPush, trajetCourt } from "@/lib/push";
import { DELAI_REPONSE_H, ENGAGEMENT_CLIENT, baisse, enAttente, expirerContreOffres, prixMaximum, prixMinimum, type ContreOffre } from "@/lib/contre-offre";
import { conclure, prevenirClientSansSuite, prevenirTransporteur } from "@/lib/contre-offre-serveur";

export const maxDuration = 30;

/* eslint-disable @typescript-eslint/no-explicit-any */
const non = (error: string, status: number) => NextResponse.json({ error }, { status });

// Contre-offre du client sur une offre de devis.
//   { action: "proposer", offre_id, prix, engagement: true }   par le client
//   { action: "retirer", id }                                   par le client, tant qu'il n'y a pas de réponse
//   { action: "repondre", id, accepter: boolean }               par le transporteur
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return non("Connexion requise", 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const admin = createAdminClient();

  /* ---------- Le client propose son prix ---------- */
  if (b.action === "proposer") {
    if (typeof b.offre_id !== "string") return non("Offre manquante", 400);
    const { data: offre } = await admin.from("offres")
      .select("id, transporteur_id, statut, prix_ttc, created_at, validite_jours, demande:demandes(id, numero, client_id, statut, mode, depart_adresse, arrivee_adresse, date_aller, annulation_demandee_at, annulation_decision)")
      .eq("id", b.offre_id).maybeSingle();
    const d = (offre as any)?.demande;
    if (!offre || !d) return non("Offre introuvable", 404);
    if (d.client_id !== user.id) return non("Accès refusé", 403);
    if (d.statut !== "ouverte" || d.mode !== "devis") return non("Cette demande n'est plus ouverte.", 409);
    if (d.annulation_demandee_at && !d.annulation_decision) return non("Une annulation est en cours d'examen sur cette demande.", 409);
    if (!["envoyee", "consultee"].includes((offre as any).statut)) return non("Cette offre n'est plus disponible.", 409);
    const o = offre as any;
    if (o.validite_jours && new Date(o.created_at).getTime() + Number(o.validite_jours) * 86400000 < Date.now()) return non("Cette offre n'est plus valable.", 409);
    if (b.engagement !== true) return non("Cochez la case d'engagement pour envoyer votre proposition.", 400);

    const initial = Number(o.prix_ttc);
    const prix = Math.round(Number(b.prix));
    const min = prixMinimum(initial), max = prixMaximum(initial);
    if (!Number.isFinite(prix) || prix < min || prix > max) {
      return non(`Proposez un prix entre ${min.toLocaleString("fr-FR")} € et ${max.toLocaleString("fr-FR")} €.`, 400);
    }

    for (const tombee of await expirerContreOffres(admin, d.id)) await prevenirClientSansSuite(admin, tombee, "silence");
    const { data: deja } = await admin.from("contre_offres").select("offre_id, statut").eq("demande_id", d.id).neq("statut", "retiree");
    if ((deja ?? []).some((c: any) => c.statut === "en_attente")) return non("Vous avez déjà une proposition en attente sur cette demande.", 409);
    if ((deja ?? []).some((c: any) => c.offre_id === o.id)) return non("Vous avez déjà proposé un prix sur cette offre.", 409);

    const { data: reglage } = await admin.from("transporteur_reglages").select("contre_offre_auto").eq("transporteur_id", o.transporteur_id).maybeSingle();
    const auto = Number(reglage?.contre_offre_auto ?? 0);
    const dOffice = auto > 0 && baisse(initial, prix) <= auto;
    const maintenant = new Date();

    const { data: cree, error } = await admin.from("contre_offres").insert({
      offre_id: o.id, demande_id: d.id, client_id: user.id, transporteur_id: o.transporteur_id,
      prix_initial: initial, prix_propose: prix,
      statut: dOffice ? "acceptee_auto" : "en_attente",
      expire_le: new Date(maintenant.getTime() + DELAI_REPONSE_H * 3600000).toISOString(),
      repondu_le: dOffice ? maintenant.toISOString() : null,
      engagement_texte: ENGAGEMENT_CLIENT(prix),
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || null,
      user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300) || null,
    }).select("*").single();
    if (error || !cree) return non("Votre proposition n'a pas pu être enregistrée. Une autre est peut-être déjà en cours.", 409);
    const co = cree as ContreOffre;

    if (dOffice) {
      const r = await conclure(admin, co, true);
      if (!r.ok) {
        await admin.from("contre_offres").update({ statut: "expiree" }).eq("id", co.id);
        return non(r.error, r.status);
      }
      return NextResponse.json({ ok: true, conclu: true, prix });
    }
    await prevenirTransporteur(admin, co, d);
    return NextResponse.json({ ok: true, conclu: false, prix, expire_le: co.expire_le });
  }

  /* ---------- Le client retire sa proposition ---------- */
  if (b.action === "retirer") {
    if (typeof b.id !== "string") return non("Proposition manquante", 400);
    const { data: retiree } = await admin.from("contre_offres").update({ statut: "retiree", repondu_le: new Date().toISOString() })
      .eq("id", b.id).eq("client_id", user.id).eq("statut", "en_attente").select("*").maybeSingle();
    if (!retiree) return non("Cette proposition a déjà reçu une réponse.", 409);
    try {
      const { data: d } = await admin.from("demandes").select("depart_adresse, arrivee_adresse").eq("id", (retiree as any).demande_id).maybeSingle();
      await envoyerPush([(retiree as any).transporteur_id], { titre: "Proposition retirée", corps: `${trajetCourt(d?.depart_adresse, d?.arrivee_adresse)} : le client a retiré sa proposition de prix. Votre offre reste en place.`, lien: "/app/pro/offres" });
    } catch { /* jamais bloquant */ }
    return NextResponse.json({ ok: true });
  }

  /* ---------- Le transporteur accepte ou refuse ---------- */
  if (b.action === "repondre") {
    if (typeof b.id !== "string" || typeof b.accepter !== "boolean") return non("Requête invalide", 400);
    const { data: lue } = await admin.from("contre_offres").select("*").eq("id", b.id).eq("transporteur_id", user.id).maybeSingle();
    const co = lue as ContreOffre | null;
    if (!co) return non("Proposition introuvable", 404);
    if (co.statut !== "en_attente") return non("Cette proposition a déjà reçu une réponse.", 409);
    if (!enAttente(co)) {
      for (const tombee of await expirerContreOffres(admin, co.demande_id)) await prevenirClientSansSuite(admin, tombee, "silence");
      return non(`Le délai de ${DELAI_REPONSE_H} heures est dépassé : la proposition est tombée, votre offre reste à son prix.`, 409);
    }
    // Verrou : une seule réponse compte
    const { data: prise } = await admin.from("contre_offres")
      .update({ statut: b.accepter ? "acceptee" : "refusee", repondu_le: new Date().toISOString() })
      .eq("id", co.id).eq("statut", "en_attente").select("*").maybeSingle();
    if (!prise) return non("Cette proposition a déjà reçu une réponse.", 409);

    if (!b.accepter) {
      await prevenirClientSansSuite(admin, prise as ContreOffre, "refus");
      return NextResponse.json({ ok: true, conclu: false });
    }
    const r = await conclure(admin, prise as ContreOffre, false);
    if (!r.ok) {
      await admin.from("contre_offres").update({ statut: "expiree" }).eq("id", co.id);
      return non(r.error, r.status);
    }
    return NextResponse.json({ ok: true, conclu: true });
  }

  return non("Action inconnue", 400);
}
