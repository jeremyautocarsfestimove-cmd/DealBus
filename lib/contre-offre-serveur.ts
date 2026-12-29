// Contre-offre, côté serveur : conclusion de la réservation et messages aux deux parties.
import { envoyer, echap, url } from "@/lib/annulations";
import { envoyerPush, envoyerPushAdmins, eurosPush, trajetCourt } from "@/lib/push";
import { commissionTaux, notifierTransporteur } from "@/lib/selection";
import { baisse, DELAI_REPONSE_H, type ContreOffre } from "@/lib/contre-offre";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;
/* eslint-disable @typescript-eslint/no-explicit-any */
const e = (n: number) => `${Number(n).toLocaleString("fr-FR")} €`;
const emailDe = async (admin: Admin, id: string) => (await admin.auth.admin.getUserById(id)).data?.user?.email ?? null;

// Le prix proposé est accepté (d'office ou par le transporteur) : la mission est créée à ce prix.
// La commission garde le taux de l'offre d'origine, appliqué au prix accepté.
export async function conclure(admin: Admin, co: ContreOffre, auto: boolean): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const { data: offre } = await admin.from("offres")
    .select("id, transporteur_id, statut, engagement_taux, demande:demandes(id, numero, client_id, statut, depart_adresse, arrivee_adresse)")
    .eq("id", co.offre_id).maybeSingle();
  const d = (offre as any)?.demande;
  if (!offre || !d) return { ok: false, error: "Offre introuvable", status: 404 };
  if (d.statut !== "ouverte") return { ok: false, error: "Cette demande n'est plus ouverte.", status: 409 };
  if (!["envoyee", "consultee"].includes((offre as any).statut)) return { ok: false, error: "Cette offre n'est plus disponible.", status: 409 };

  const prix = Number(co.prix_propose);
  const taux = Number((offre as any).engagement_taux) || commissionTaux(Number(co.prix_initial), "devis");
  const commission = Math.round(prix * taux) / 100;

  const { error: mErr } = await admin.from("missions").insert({
    demande_id: d.id, client_id: d.client_id, transporteur_id: co.transporteur_id,
    prix_final: prix, source: "devis", commission_taux: taux, commission_montant: commission,
  });
  if (mErr) return { ok: false, error: "La réservation n'a pas pu être créée.", status: 500 };

  await Promise.all([
    admin.from("offres").update({ statut: "retenue", prix_ttc: prix, engagement_commission: commission }).eq("id", co.offre_id),
    admin.from("offres").update({ statut: "non_retenue" }).eq("demande_id", d.id).neq("id", co.offre_id),
    admin.from("demandes").update({ statut: "confirmee" }).eq("id", d.id),
  ]);

  const trajet = trajetCourt(d.depart_adresse, d.arrivee_adresse);
  const long = `${d.depart_adresse} → ${d.arrivee_adresse}`;
  try {
    await envoyerPushAdmins({ titre: "Réservation confirmée (prix proposé par le client)", corps: `${trajet} : ${eurosPush(prix)} au lieu de ${eurosPush(Number(co.prix_initial))}, commission ${eurosPush(commission)}.`, lien: `/app/admin/demandes/${d.id}` });
    await envoyerPush([co.transporteur_id], {
      titre: `Réservation conclue à ${e(prix)}`,
      corps: auto ? `${trajet} : le client a proposé ce prix, accepté d'office selon votre réglage.` : `${trajet} : vous avez accepté le prix du client.`,
      lien: "/app/pro/offres",
    });
    await notifierTransporteur(admin, co.transporteur_id, d.client_id, long, prix, false, true);
    await envoyerPush([d.client_id], { titre: "Votre prix est accepté", corps: `${trajet} : réservation confirmée à ${e(prix)}. Les coordonnées du transporteur sont affichées.`, lien: `/app/demandes/${d.id}` });
    const mail = await emailDe(admin, d.client_id);
    if (mail) {
      await envoyer(mail, `Votre prix est accepté, demande n° ${d.numero}`, "Votre réservation est confirmée",
        [`Le transporteur a accepté votre proposition sur le trajet <strong>${echap(long)}</strong>.`,
         `Prix convenu : <strong>${e(prix)} TTC</strong> (son offre était à ${e(Number(co.prix_initial))}). Vous réglez ce montant directement au transporteur.`,
         "Ses coordonnées sont maintenant affichées sur votre demande. Il vous envoie son contrat."],
        { label: "Voir ma réservation", url: url(`/mes-demandes/${d.id}`) });
    }
    const { data: autres } = await admin.from("offres").select("transporteur_id").eq("demande_id", d.id).neq("id", co.offre_id);
    await envoyerPush((autres ?? []).map((o: any) => o.transporteur_id), { titre: "Offre non retenue", corps: `${trajet} : le client a choisi une autre offre.`, lien: "/app/pro/offres" });
  } catch { /* les messages ne bloquent jamais la réservation */ }
  return { ok: true };
}

// Proposition à valider : le transporteur est prévenu, il a 48 h.
export async function prevenirTransporteur(admin: Admin, co: ContreOffre, d: { numero: number; depart_adresse: string; arrivee_adresse: string }) {
  try {
    const trajet = trajetCourt(d.depart_adresse, d.arrivee_adresse);
    const pct = String(baisse(co.prix_initial, co.prix_propose)).replace(".", ",");
    await envoyerPush([co.transporteur_id], { titre: `Le client propose ${e(co.prix_propose)}`, corps: `${trajet} : votre offre est à ${e(co.prix_initial)} (${pct} % de moins). Réponse attendue sous ${DELAI_REPONSE_H} h.`, lien: "/app/pro/offres" });
    const mail = await emailDe(admin, co.transporteur_id);
    if (mail) {
      await envoyer(mail, `Le client propose ${e(co.prix_propose)}, demande n° ${d.numero}`, "Un client vous propose son prix",
        [`Sur le trajet <strong>${echap(`${d.depart_adresse} → ${d.arrivee_adresse}`)}</strong>, votre offre est à ${e(co.prix_initial)} TTC.`,
         `Le client propose <strong>${e(co.prix_propose)} TTC</strong>, soit ${pct} % de moins. Sa proposition l'engage : si vous acceptez, la réservation est conclue à ce prix.`,
         `Vous avez ${DELAI_REPONSE_H} heures pour accepter ou refuser. Sans réponse, la proposition tombe et votre offre reste valable à son prix.`],
        { label: "Répondre à la proposition", url: url("/pro/offres") },
        "Pour ne plus avoir à répondre, réglez une baisse acceptée d'office (5 ou 10 %) dans Mon entreprise.");
    }
  } catch { /* jamais bloquant */ }
}

// Le transporteur garde son prix, ou n'a pas répondu : le client est prévenu, l'offre d'origine reste valable.
export async function prevenirClientSansSuite(admin: Admin, co: ContreOffre, motif: "refus" | "silence") {
  try {
    const { data: d } = await admin.from("demandes").select("id, numero, statut, depart_adresse, arrivee_adresse").eq("id", co.demande_id).maybeSingle();
    if (!d || d.statut !== "ouverte") return;
    const trajet = trajetCourt(d.depart_adresse, d.arrivee_adresse);
    await envoyerPush([co.client_id], {
      titre: motif === "refus" ? "Le transporteur garde son prix" : "Pas de réponse à votre proposition",
      corps: `${trajet} : son offre à ${e(co.prix_initial)} reste valable. Vous pouvez la retenir ou choisir une autre offre.`,
      lien: `/app/demandes/${d.id}`,
    });
    const mail = await emailDe(admin, co.client_id);
    if (mail) {
      await envoyer(mail, motif === "refus" ? `Le transporteur garde son prix, demande n° ${d.numero}` : `Pas de réponse à votre proposition, demande n° ${d.numero}`,
        motif === "refus" ? "Le transporteur garde son prix" : "Votre proposition est restée sans réponse",
        [motif === "refus"
          ? `Le transporteur n'a pas retenu votre proposition de ${e(co.prix_propose)} sur le trajet <strong>${echap(`${d.depart_adresse} → ${d.arrivee_adresse}`)}</strong>.`
          : `Le transporteur n'a pas répondu dans les ${DELAI_REPONSE_H} heures à votre proposition de ${e(co.prix_propose)} sur le trajet <strong>${echap(`${d.depart_adresse} → ${d.arrivee_adresse}`)}</strong>.`,
         `Son offre à <strong>${e(co.prix_initial)} TTC</strong> reste valable. Vous êtes libre de la retenir, ou de choisir une autre offre.`],
        { label: "Revoir mes offres", url: url(`/mes-demandes/${d.id}`) });
    }
  } catch { /* jamais bloquant */ }
}
