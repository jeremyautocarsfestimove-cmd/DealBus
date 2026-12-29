"use client";

import { useEffect, useState } from "react";
import { LogoDealbus } from "./logo";

// Animation d'ouverture (« le plongeon ») : jouée au lancement de l'appli seulement, sur n'importe quel écran.
// - Démarrage : un petit script pose la classe « app-ouvre » avant le premier affichage, l'écran est orange tout de suite.
// - Retour depuis l'arrière-plan : rien n'est rejoué, l'écran est retrouvé tel quel.
// Dans un navigateur, elle ne se joue qu'une fois, à l'arrivée sur l'écran de bienvenue.
export const EVT_OUVERTURE = "dealbus-ouverture";
const CLE = "dealbus_ouverte"; // vidée par le téléphone quand l'appli est fermée
const DUREE = 3800;

const SCRIPT = `try{var a=/DealBusApp/i.test(navigator.userAgent),b=location.pathname==="/app/connexion"&&!/[?&]vue=/.test(location.search);if((a||b)&&sessionStorage.getItem("${CLE}")!=="1"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("app-ouvre")}catch(e){}`;

export function Ouverture() {
  const [n, setN] = useState(0);

  useEffect(() => {
    const h = document.documentElement;
    let fin: ReturnType<typeof setTimeout> | undefined;
    const jouer = () => {
      clearTimeout(fin);
      h.classList.add("app-ouvre");
      h.classList.remove("app-fond");
      setN((x) => x + 1);
      window.dispatchEvent(new Event(EVT_OUVERTURE));
      fin = setTimeout(() => {
        try { sessionStorage.setItem(CLE, "1"); } catch { /* stockage indisponible */ }
        h.classList.remove("app-ouvre");
        setN(0);
      }, DUREE);
    };
    // /app renvoie parfois tout de suite vers un autre écran (voir activer.tsx) : c'est lui qui jouera l'animation
    if (h.classList.contains("app-ouvre") && !h.classList.contains("app-renvoi")) jouer();

    // Retour depuis l'arrière-plan : l'appli est restée ouverte, on retrouve l'écran tel quel, sans animation.
    return () => { clearTimeout(fin); h.classList.remove("app-ouvre", "app-fond"); };
  }, []);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      {n > 0 && (
        <div className="ouv" aria-hidden="true" key={n}>
          <div className="fond3" />
          <LogoDealbus className="grand" surOrange anime />
        </div>
      )}
    </>
  );
}
