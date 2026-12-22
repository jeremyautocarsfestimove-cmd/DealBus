// Site en vitrine : quand les applis sont publiées, dealbus.fr ne garde que la présentation,
// la demande de devis et l'inscription des transporteurs. Tout le suivi se fait dans l'appli.
// Éteint par défaut. S'allume avec NEXT_PUBLIC_VITRINE=1, une fois les deux applis en ligne.
//   NEXT_PUBLIC_APP_STORE_URL   lien de la fiche App Store
//   NEXT_PUBLIC_PLAY_STORE_URL  lien de la fiche Google Play
export const VITRINE = process.env.NEXT_PUBLIC_VITRINE === "1";
export const LIEN_APP_STORE = process.env.NEXT_PUBLIC_APP_STORE_URL ?? "";
export const LIEN_PLAY_STORE = process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? "";

// La coque de l'appli se reconnaît à son agent utilisateur (mobile/capacitor.config.ts)
export const dansAppli = (agent: string | null | undefined) => /DealBusApp/i.test(agent ?? "");

// Pages réservées à l'appli. /pro seul reste ouvert : présentation et inscription des transporteurs
// (l'espace connecté y est fermé dans la page elle-même). L'administration n'est jamais concernée.
const RESERVE = ["/mes-demandes", "/compte", "/retours", "/app"];
export function reserveAppli(chemin: string): "client" | "pro" | null {
  if (chemin.startsWith("/pro/")) return "pro";
  if (chemin.startsWith("/app/pro")) return "pro";
  return RESERVE.some((p) => chemin === p || chemin.startsWith(p + "/")) ? "client" : null;
}
