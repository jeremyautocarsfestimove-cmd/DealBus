// Facturation des commissions — pourcentages DealBus inchangés :
// • offres envoyées sous CGU 1.2 et suivantes : la commission est facturée 30 jours avant le départ
//   (ou dès la réservation si le départ est plus proche) et acquise à cette date ;
// • offres antérieures (CGU 1.1) : la commission est due une fois le transport effectué,
//   facture émise le lendemain de la fin du transport ;
// • une facture par mission, émise automatiquement (cron quotidien) ;
// • la commission est un montant TTC (taux × prix TTC de la mission), TVA 20 % récupérable.
// SERVEUR UNIQUEMENT.

import { createAdminClient } from "./supabase/admin";
import { creerClient, creerFacture, envoyerFacture } from "./qonto";

export type MissionAFacturer = {
  id: string;
  transporteurId: string;
  transporteur: string;
  numero: number | null;
  trajet: string;
  dateTransport: string;     // fin du transport (YYYY-MM-DD)
  prixTtc: number;
  taux: number;
  commissionTtc: number;
  erreur: string | null;     // dernière erreur d'émission
  avantDepart: boolean;      // règle CGU 1.2 : facturée 30 jours avant le départ, et non après le transport
  echeance: string;          // date à partir de laquelle la facture est due (YYYY-MM-DD)
  confrere?: boolean;        // mission reprise dans la bourse entre confrères (table missions_confreres)
};

// Les offres envoyées sous cette version des CGU, ou une suivante, sont facturées 30 jours avant le départ.
const VERSION_AVANT_DEPART = 1.2;
const JOURS_AVANT_DEPART = 30;
// Retours à vide : pas d'offre, donc pas de version enregistrée. La règle vaut pour les réservations faites à partir de cette date.
const RETOURS_AVANT_DEPART_DEPUIS = "2026-12-28";
const moinsJours = (date: string, n: number) => new Date(new Date(`${date}T12:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10);

/* eslint-disable @typescript-eslint/no-explicit-any */
// Indique, mission par mission, si la règle « 30 jours avant le départ » s'applique (version des CGU de l'offre retenue).
async function reglesDesMissions(admin: ReturnType<typeof createAdminClient>, missions: any[]): Promise<Map<string, boolean>> {
  const demandes = [...new Set(missions.map((m) => m.demande_id).filter(Boolean))];
  const { data: offres } = demandes.length
    ? await admin.from("offres").select("demande_id, transporteur_id, engagement_cgu_version").in("demande_id", demandes)
    : { data: [] as any[] };
  const version = new Map<string, number>();
  for (const o of (offres ?? []) as any[]) version.set(`${o.demande_id}:${o.transporteur_id}`, parseFloat(o.engagement_cgu_version ?? "") || 0);
  const regles = new Map<string, boolean>();
  for (const m of missions) {
    regles.set(m.id, m.demande_id
      ? (version.get(`${m.demande_id}:${m.transporteur_id}`) ?? 0) >= VERSION_AVANT_DEPART
      : String(m.created_at ?? "").slice(0, 10) >= RETOURS_AVANT_DEPART_DEPUIS);
  }
  return regles;
}

export const TVA = 0.2;
export const arrondi2 = (n: number) => Math.round(n * 100) / 100;
export const ht = (ttc: number) => arrondi2(ttc / (1 + TVA));

const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); // YYYY-MM-DD, heure de Paris

// Missions à facturer aujourd'hui et pas encore facturées :
// règle 1.2, départ dans 30 jours ou moins ; règle 1.1, transport terminé (au plus tard hier).
export async function missionsAFacturer(): Promise<MissionAFacturer[]> {
  const admin = createAdminClient();
  const { data } = await admin.from("missions")
    .select("id, demande_id, transporteur_id, created_at, prix_final, commission_taux, commission_montant, statut, facture_id, facturation_erreur, annulation_demandee_at, annulation_decision, demande:demandes(numero, depart_adresse, arrivee_adresse, date_aller, date_retour), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo), transporteur:transporteurs(raison_sociale)")
    .is("facture_id", null)
    .in("statut", ["a_venir", "terminee_declaree"]);

  const today = aujourdhui();
  const regles = await reglesDesMissions(admin, (data ?? []) as any[]);
  return ((data ?? []) as any[])
    .map((m) => {
      const avantDepart = regles.get(m.id) ?? false;
      const depart = m.demande ? m.demande.date_aller : m.retour?.date_dispo;
      const fin = m.demande ? (m.demande.date_retour || m.demande.date_aller) : m.retour?.date_dispo;
      return { ...m, avantDepart, fin, echeance: avantDepart && depart ? moinsJours(String(depart).slice(0, 10), JOURS_AVANT_DEPART) : fin };
    })
    // Règle 1.2 : annulation demandée et pas encore tranchée, on attend la décision (la date retenue est celle de la demande)
    .filter((m) => !(m.avantDepart && m.annulation_demandee_at && !m.annulation_decision))
    .map((m) => ({
      id: m.id,
      transporteurId: m.transporteur_id,
      transporteur: m.transporteur?.raison_sociale ?? "Transporteur",
      numero: m.demande?.numero ?? null,
      trajet: `${m.demande?.depart_adresse ?? m.retour?.depart_adresse ?? "?"} → ${m.demande?.arrivee_adresse ?? m.retour?.arrivee_adresse ?? "?"}`,
      dateTransport: m.fin,
      avantDepart: m.avantDepart,
      echeance: m.echeance,
      prixTtc: Number(m.prix_final),
      taux: Number(m.commission_taux),
      commissionTtc: Number(m.commission_montant),
      erreur: m.facturation_erreur ?? null,
    } as MissionAFacturer))
    .concat(await missionsConfreres(admin))
    // Commission nulle (comptes de démonstration) : rien à facturer
    .filter((m) => m.commissionTtc > 0)
    .filter((m) => m.dateTransport && (m.avantDepart ? m.echeance <= today : m.dateTransport < today))
    .sort((a, b) => (a.echeance < b.echeance ? -1 : 1));
}

// Bourse entre confrères : missions reprises, commission due par le repreneur, facturée 30 jours avant le départ
// (ou dès la reprise si le départ est plus proche). Si la colonne n'existe pas encore, la liste est vide.
async function missionsConfreres(admin: ReturnType<typeof createAdminClient>): Promise<MissionAFacturer[]> {
  const { data } = await admin.from("missions_confreres")
    .select("id, repreneur_id, depart_adresse, arrivee_adresse, date_mission, prix_ht, commission_taux, commission_montant, facturation_erreur, repreneur:transporteurs!missions_confreres_repreneur_id_fkey(raison_sociale)")
    .eq("statut", "reprise").is("facture_id", null).gt("commission_montant", 0);
  return ((data ?? []) as any[]).map((m) => {
    const jour = String(m.date_mission).slice(0, 10);
    return {
      id: m.id,
      transporteurId: m.repreneur_id,
      transporteur: m.repreneur?.raison_sociale ?? "Transporteur",
      numero: null,
      trajet: `${m.depart_adresse} → ${m.arrivee_adresse}`,
      dateTransport: jour,
      avantDepart: true,
      echeance: moinsJours(jour, JOURS_AVANT_DEPART),
      prixTtc: arrondi2(Number(m.prix_ht) * 1.1),
      taux: Number(m.commission_taux),
      commissionTtc: Number(m.commission_montant),
      erreur: m.facturation_erreur ?? null,
      confrere: true,
    } as MissionAFacturer;
  });
}

// Prochaines factures : celles qui partiront dans les jours qui viennent (pour information).
// « dateTransport » est la fin du transport, « echeance » le jour où la facture sera due.
export async function prochainesFactures(jours = 14): Promise<{ id: string; transporteur: string; numero: number | null; dateTransport: string; echeance: string; avantDepart: boolean; commissionTtc: number }[]> {
  const admin = createAdminClient();
  const { data } = await admin.from("missions")
    .select("id, demande_id, transporteur_id, created_at, commission_montant, demande:demandes(numero, date_aller, date_retour), retour:retours_vide(date_dispo), transporteur:transporteurs(raison_sociale)")
    .is("facture_id", null).in("statut", ["a_venir", "terminee_declaree"]);
  const today = aujourdhui();
  const limite = new Date(Date.now() + jours * 86400000).toISOString().slice(0, 10);
  const regles = await reglesDesMissions(admin, (data ?? []) as any[]);
  return ((data ?? []) as any[])
    .map((m) => {
      const avantDepart = regles.get(m.id) ?? false;
      const depart = m.demande ? m.demande.date_aller : m.retour?.date_dispo;
      const fin = m.demande ? (m.demande.date_retour || m.demande.date_aller) : (m.retour?.date_dispo ?? "");
      return { id: m.id, transporteur: m.transporteur?.raison_sociale ?? "", numero: m.demande?.numero ?? null, dateTransport: fin, avantDepart, echeance: avantDepart && depart ? moinsJours(String(depart).slice(0, 10), JOURS_AVANT_DEPART) : fin, commissionTtc: Number(m.commission_montant) };
    })
    .concat((await missionsConfreres(admin)).map((m) => ({ id: m.id, transporteur: m.transporteur, numero: null, dateTransport: m.dateTransport, avantDepart: true, echeance: m.echeance, commissionTtc: m.commissionTtc })))
    .filter((m) => m.echeance && (m.avantDepart ? m.echeance > today : m.echeance >= today) && m.echeance <= limite)
    .sort((a, b) => (a.echeance < b.echeance ? -1 : 1));
}

// Émet la facture d'une mission dans Qonto et l'envoie au transporteur.
export async function emettreFacture(m: MissionAFacturer): Promise<{ numero: string | null }> {
  const admin = createAdminClient();
  try {
    const { data: t } = await admin.from("transporteurs")
      .select("id, raison_sociale, siren, depot_adresse, qonto_client_id, profile:profiles(email)")
      .eq("id", m.transporteurId).single();
    const tr = t as any;
    const email = tr?.profile?.email ?? null;
    if (!email) throw new Error("pas d'email sur le compte transporteur");

    let clientId = tr.qonto_client_id as string | null;
    if (!clientId) {
      clientId = await creerClient({ raison_sociale: tr.raison_sociale, siren: tr.siren, email, depot_adresse: tr.depot_adresse });
      await admin.from("transporteurs").update({ qonto_client_id: clientId }).eq("id", tr.id);
    }

    const montantHt = ht(m.commissionTtc);
    const tva = arrondi2(montantHt * TVA);
    const dateFr = new Date(m.dateTransport).toLocaleDateString("fr-FR");
    const fq = await creerFacture({
      clientId, dateEmission: aujourdhui(), debut: m.dateTransport, fin: m.dateTransport,
      intitule: m.confrere ? `mission entre confrères du ${dateFr}` : m.numero ? `mission #${m.numero} du ${dateFr}` : `retour à vide du ${dateFr}`,
      lignes: [{
        title: m.confrere ? "Commission mission entre confrères" : m.numero ? `Commission mission #${m.numero}` : "Commission retour à vide",
        description: `${m.trajet}\nTransport ${m.avantDepart ? "prévu" : "réalisé"} le ${dateFr}\nPrix de la mission ${m.prixTtc.toLocaleString("fr-FR")} € TTC, commission ${m.taux} % = ${m.commissionTtc.toLocaleString("fr-FR")} € TTC`,
        ht: montantHt,
      }],
    });

    const { data: f, error } = await admin.from("factures").insert({
      ...(m.confrere ? { mission_confrere_id: m.id } : { mission_id: m.id }), transporteur_id: m.transporteurId, date_transport: m.dateTransport, numero: fq.number,
      montant_ht: montantHt, montant_tva: tva, montant_ttc: arrondi2(montantHt + tva), qonto_invoice_id: fq.id,
    }).select("id").single();
    if (error) throw new Error(error.message);
    if (m.confrere) await admin.from("missions_confreres").update({ facture_id: f.id, facturation_erreur: null }).eq("id", m.id);
    else await admin.from("missions").update({ facture_id: f.id, facturation: "facturee", facturation_erreur: null }).eq("id", m.id);

    await envoyerFacture(fq.id, email, `Facture de commission DealBus${fq.number ? ` ${fq.number}` : ""}`,
      m.avantDepart
        ? `Bonjour,\n\nVotre transport du ${dateFr}${m.numero ? ` (mission #${m.numero})` : ""} a lieu dans 30 jours ou moins : veuillez trouver ci-jointe la facture de commission DealBus correspondante, émise à cette échéance comme le prévoient les CGU (article 12).\n\nElle est payable à réception, au plus tard sous 15 jours. Merci pour votre confiance.\n\nL'équipe DealBus\ncontact@dealbus.fr`
        : `Bonjour,\n\nVotre transport du ${dateFr}${m.numero ? ` (mission #${m.numero})` : ""} est terminé : veuillez trouver ci-jointe la facture de commission DealBus correspondante.\n\nElle est payable à réception. Merci pour votre confiance.\n\nL'équipe DealBus\ncontact@dealbus.fr`);
    await admin.from("factures").update({ envoyee_le: new Date().toISOString() }).eq("id", f.id);
    return { numero: fq.number };
  } catch (e) {
    await admin.from(m.confrere ? "missions_confreres" : "missions").update({ facturation_erreur: (e as Error).message.slice(0, 500) }).eq("id", m.id);
    throw e;
  }
}

// Émet toutes les factures dues (utilisé par le cron et le bouton « Tout émettre »)
export async function emettreFacturesDues(): Promise<{ ok: number; erreurs: { mission: string; erreur: string }[] }> {
  const dues = await missionsAFacturer();
  let ok = 0;
  const erreurs: { mission: string; erreur: string }[] = [];
  for (const m of dues) {
    try { await emettreFacture(m); ok++; }
    catch (e) { erreurs.push({ mission: m.numero ? `#${m.numero} (${m.transporteur})` : m.transporteur, erreur: (e as Error).message }); }
  }
  return { ok, erreurs };
}
