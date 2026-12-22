import "./app.css";
import { PoserModeApp } from "./poser";

// Les écrans de l'appli (/app/…) : mise en page de la maquette, sans le menu ni le pied de page du site.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <div className="appli"><PoserModeApp />{children}</div>;
}
