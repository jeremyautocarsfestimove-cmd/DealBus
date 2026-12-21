import { ActiverModeApp } from "./activer";

// Point d'entrée de la coque App Store / Google Play : active le « mode appli »
// (barre de menu flottante en bas) puis envoie vers l'espace qui correspond au compte.
// /app?quitter=1 revient au site normal.
export const metadata = { title: "DealBus, l'appli", robots: { index: false, follow: false } };

export default function AppPage() {
  return <ActiverModeApp />;
}
