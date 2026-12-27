// Bourse entre confrères : commission DealBus due par le transporteur qui reprend la mission.
// Même barème que pour un transport classique (9 % jusqu'à 2 000 €, 7 % jusqu'à 5 000 €, 5 % au-delà),
// appliqué au prix TTC. Le prix de la bourse est saisi hors taxes : on y ajoute la TVA transport de 10 %.
// Utilisable côté navigateur comme côté serveur : aucun secret ici.
export const TVA_TRANSPORT = 0.1;
const arrondi = (n: number) => Math.round(n * 100) / 100;

export function commissionBourse(prixHt: number): { prixTtc: number; taux: number; montant: number } {
  const prixTtc = arrondi(Number(prixHt) * (1 + TVA_TRANSPORT));
  const taux = prixTtc <= 2000 ? 9 : prixTtc <= 5000 ? 7 : 5;
  return { prixTtc, taux, montant: arrondi((prixTtc * taux) / 100) };
}

const eur = (n: number) => Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
// Phrase affichée avant la reprise : le repreneur sait ce qu'il devra à DealBus
export const phraseCommission = (prixHt: number) => {
  const c = commissionBourse(prixHt);
  return `Commission DealBus : ${c.taux} % du prix TTC (${eur(c.prixTtc)}), soit ${eur(c.montant)} TTC, facturée 30 jours avant le départ.`;
};
