// Montant en euros avec deux décimales : 1 234,50 €
export const euros = (n: number) => Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
