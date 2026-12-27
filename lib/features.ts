// Modules mis en suspens — un seul endroit pour les rallumer.
// Les tables, routes API et pages admin restent en place : seules les
// entrées côté client et transporteur sont masquées.
export const FEATURES = {
  enchere: false,   // mode enchère inversée sur les demandes
  retours: true,    // trajets retour à vide publiés par les transporteurs (rallumés le 27/12/2026, avec l'alerte client)
  calculateur: false, // calculateur de coût de revient dans le formulaire de devis (pas encore au point)
  fraisService: false, // frais de service payés en ligne par le client : abandonné le 27/12/2026
  bourse: true,        // bourse de missions entre transporteurs, à la commission (allumée le 27/12/2026)
};
