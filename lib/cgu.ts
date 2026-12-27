// Version courante des CGU. À incrémenter à chaque modification de fond :
// les transporteurs devront accepter à nouveau avant d'accéder aux demandes.
export const CGU_VERSION = "1.3";
export const CGU_DATE = "27 décembre 2026";

// Texte d'engagement enregistré avec chaque offre (preuve mission par mission)
export const ENGAGEMENT_OFFRE = (taux: number, commission: number) =>
  `En envoyant cette offre, j'accepte de régler à DealBus, si le client me choisit, une commission de ${taux} % du prix TTC de la mission, soit ${commission.toLocaleString("fr-FR")} € TTC, facturée 30 jours avant le départ (ou dès la réservation si le départ est plus proche) et acquise à cette date, conformément aux articles 12 et 14 des CGU (version ${CGU_VERSION}).`;
