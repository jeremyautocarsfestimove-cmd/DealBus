// Modules mis en suspens — un seul endroit pour les rallumer.
// Les tables, routes API et pages admin restent en place : seules les
// entrées côté client et transporteur sont masquées.
//
// fraisService et bourse se pilotent par variable d'environnement, pour pouvoir
// les allumer sur l'aperçu Vercel sans toucher à la production :
//   NEXT_PUBLIC_FRAIS_SERVICE=1   frais de service payés en ligne par le client
//   NEXT_PUBLIC_BOURSE=1          bourse entre confrères
export const FEATURES = {
  enchere: false,   // mode enchère inversée sur les demandes
  retours: true,    // trajets retour à vide publiés par les transporteurs (rallumé le 21/12/2026, avec l'alerte client)
  calculateur: false, // calculateur de coût de revient dans le formulaire de devis (pas encore au point)
  fraisService: process.env.NEXT_PUBLIC_FRAIS_SERVICE === "1", // le client paie les frais DealBus en ligne, le transporteur ne paie plus de commission
  bourse: process.env.NEXT_PUBLIC_BOURSE === "1",              // bourse de missions entre transporteurs, sur abonnement
};
