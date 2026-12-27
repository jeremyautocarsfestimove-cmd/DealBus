// Modules mis en suspens — un seul endroit pour les rallumer.
// Les tables, routes API et pages admin restent en place : seules les
// entrées côté client et transporteur sont masquées.
export const FEATURES = {
  enchere: false,   // mode enchère inversée sur les demandes
  retours: false,   // trajets retour à vide publiés par les transporteurs
  calculateur: false, // calculateur de coût de revient dans le formulaire de devis (pas encore au point)
  // Utilisés par l'appli seulement, éteints en production tant que la variable d'environnement n'est pas posée
  fraisService: process.env.NEXT_PUBLIC_FRAIS_SERVICE === "1", // le client paie les frais DealBus en ligne
  bourse: process.env.NEXT_PUBLIC_BOURSE === "1",              // bourse de missions entre transporteurs
};
