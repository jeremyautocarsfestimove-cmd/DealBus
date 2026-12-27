import "./app.css";
import { Ouverture } from "./ouverture";
import { PoserModeApp } from "./poser";

// Les écrans de l'appli (/app/…) : mise en page de la maquette, sans le menu ni le pied de page du site.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <div className="appli"><Ouverture /><PoserModeApp />{children}</div>;
}
