import { Suspense } from "react";
import { FormDevis } from "./form";

// Demande de devis de l'appli, en 3 étapes (maquette validée, écran 3).
export const metadata = { title: "Demande de devis | DealBus", robots: { index: false, follow: false } };

export default function Devis() {
  return <div className="plein"><Suspense><FormDevis /></Suspense></div>;
}
