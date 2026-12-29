// Contre-offre du client sur une offre de devis : il propose son prix, jusqu'à 10 % sous celui du transporteur.
// Si le transporteur a réglé une baisse acceptée d'office (5 ou 10 %) et que la proposition tient dedans,
// la réservation est conclue aussitôt. Sinon il a 48 h pour accepter ou refuser ; sans réponse la proposition tombe
// et l'offre d'origine reste valable. Proposer un prix engage le client : s'il est accepté, la réservation est faite.
// SERVEUR UNIQUEMENT pour tout ce qui écrit en base.
import type { createAdminClient } from "./supabase/admin";

export const BAISSE_MAX = 10;          // en %
export const DELAI_REPONSE_H = 48;
export const CHOIX_AUTO = [0, 5, 10] as const;
export type ChoixAuto = (typeof CHOIX_AUTO)[number];

export type ContreOffre = {
  id: string; offre_id: string; demande_id: string; client_id: string; transporteur_id: string;
  prix_initial: number; prix_propose: number;
  statut: "en_attente" | "acceptee" | "acceptee_auto" | "refusee" | "retiree" | "expiree";
  expire_le: string; repondu_le: string | null; created_at: string;
};

// Prix le plus bas que le client peut proposer : 10 % de moins, arrondi à l'euro supérieur
export const prixMinimum = (prix: number) => Math.ceil(Number(prix) * (100 - BAISSE_MAX) / 100);
export const prixMaximum = (prix: number) => Math.ceil(Number(prix)) - 1;
// Baisse demandée, en % du prix de l'offre
export const baisse = (initial: number, propose: number) => Math.round((1 - Number(propose) / Number(initial)) * 1000) / 10;
export const enAttente = (c: { statut: string; expire_le: string } | null | undefined) => !!c && c.statut === "en_attente" && new Date(c.expire_le).getTime() > Date.now();
export const ENGAGEMENT_CLIENT = (prix: number) =>
  `Je propose ${Number(prix).toLocaleString("fr-FR")} € TTC pour ce transport. Si le transporteur accepte ce prix, la réservation est confirmée à ce montant et je m'engage avec lui, sans autre confirmation de ma part.`;

type Admin = ReturnType<typeof createAdminClient>;

// Les propositions restées 48 h sans réponse tombent. Renvoie celles qui viennent de tomber.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function expirerContreOffres(admin: Admin, demandeId?: string): Promise<ContreOffre[]> {
  let q = admin.from("contre_offres").update({ statut: "expiree", repondu_le: new Date().toISOString() })
    .eq("statut", "en_attente").lt("expire_le", new Date().toISOString());
  if (demandeId) q = q.eq("demande_id", demandeId);
  const { data } = await q.select("*");
  return (data ?? []) as any[];
}
