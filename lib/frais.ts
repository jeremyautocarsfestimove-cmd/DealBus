// Frais de service DealBus payés par le client (modèle « frais de service seuls »).
// Utilisable côté navigateur comme côté serveur : aucun secret ici.
//
// Règles :
// - le transporteur donne son prix, il le touche en entier ;
// - DealBus ajoute ses frais au-dessus : 9 % HT jusqu'à 2 000 €, 7 % jusqu'à 5 000 €, 5 % au-delà,
//   calculés sur le prix du transporteur, TVA 20 % en plus ;
// - le client paie les frais en ligne à la réservation, le transport se règle avec le transporteur ;
// - les frais sont acquis à la réservation et ne sont pas remboursés ;
// - clients publics payant par mandat administratif (écoles, collectivités) : pas de paiement en ligne,
//   la commission reste facturée au transporteur après le transport.
import { FEATURES } from "./features";

export const TVA_FRAIS = 0.2;
export const GRILLE_VERSION = "2026-12";

// Grille d'annulation commune, appliquée entre le client et le transporteur.
// Ce que le client doit au transporteur s'il annule le transport.
export const GRILLE_ANNULATION: { quand: string; du: string }[] = [
  { quand: "Plus de 30 jours avant le départ", du: "rien à payer au transporteur" },
  { quand: "De 30 à 15 jours avant", du: "30 % du prix du transport" },
  { quand: "De 14 à 8 jours avant", du: "50 % du prix du transport" },
  { quand: "Moins de 8 jours avant", du: "100 % du prix du transport" },
];

const arrondi = (n: number) => Math.round(n * 100) / 100;

export function tauxFrais(prixTransport: number): number {
  return prixTransport <= 2000 ? 9 : prixTransport <= 5000 ? 7 : 5;
}

export type Frais = { taux: number; ht: number; tva: number; ttc: number; total: number };

export function calculFrais(prixTransport: number): Frais {
  const taux = tauxFrais(prixTransport);
  const ht = arrondi((prixTransport * taux) / 100);
  const tva = arrondi(ht * TVA_FRAIS);
  const ttc = arrondi(ht + tva);
  return { taux, ht, tva, ttc, total: arrondi(prixTransport + ttc) };
}

export const ORGANISMES_PUBLICS = ["ecole", "collectivite"];

// Le client de cette demande paie-t-il les frais en ligne ?
export function fraisPayesParClient(organisme?: string | null): boolean {
  return FEATURES.fraisService && !ORGANISMES_PUBLICS.includes(organisme ?? "");
}

export const euros = (n: number) => Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
