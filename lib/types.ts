export type DemandeMode = "devis" | "enchere";
export type DemandeStatut = "ouverte" | "selection" | "confirmee" | "annulee" | "expiree";

export interface Demande {
  id: string;
  numero: number;
  mode: DemandeMode;
  statut: DemandeStatut;
  type_trajet: "aller_retour" | "aller_simple" | "circuit";
  depart_adresse: string;
  depart_departement?: string | null;
  arrivee_adresse: string;
  date_aller: string;
  heure_aller: string | null;
  distance_km: number | null;
  heure_retour: string | null;
  date_retour: string | null;
  passagers: number;
  vehicule_utilise_sur_place?: boolean;
  sur_place_repondu?: boolean;
  organisme?: string | null;
  motif?: string | null;
  equipements?: string[] | null;
  heure_arrivee?: string | null;
  precisions?: string | null;
  completude?: number | null;
  annulation_motif?: string | null;
  annulation_demandee_at?: string | null;
  annulation_decision?: "validee" | "refusee" | null;
  annulation_decidee_at?: string | null;
  prix_estime: number | null;
  enchere_fin: string | null;
  created_at: string;
}

export interface Offre {
  id: string;
  demande_id: string;
  transporteur_id: string;
  statut: "envoyee" | "consultee" | "retenue" | "non_retenue";
  prix_ttc: number;
  vehicule_type: string;
  vehicule_places: number;
  vehicule_annee: number | null;
  conditions: string | null;
  acompte?: number | null; // acompte demandé à la réservation : 0, 30 ou 50 (%)
  inclus?: string[] | null;
  validite_jours?: number | null;
}

export interface TransporteurAnonyme {
  id: string;
  numero_anonyme: number;
  departement_siege: string;
  note_moyenne: number | null;
  nb_avis: number;
  nb_missions: number;
  cgv: string | null;
}

export interface RetourVide {
  id: string;
  statut: "publie" | "demande_recue" | "confirme" | "expire" | "annule";
  depart_adresse: string;
  arrivee_adresse: string;
  date_dispo: string;
  heure_apres: string | null;
  places: number;
  prix_fixe: number;
  perimetre_km?: number;
}
