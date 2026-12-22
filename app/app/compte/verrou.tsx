"use client";

import { useEffect, useState } from "react";
import { Ic } from "../ok";

// Réglage « Verrouillage par Face ID ou empreinte ». N'apparaît que dans l'appli installée,
// sur un téléphone qui a la biométrie activée. Le verrou lui-même est tenu par components/AppNatif.
/* eslint-disable @typescript-eslint/no-explicit-any */
export function VerrouBiometrique() {
  const [dispo, setDispo] = useState(false);
  const [actif, setActif] = useState(false);

  useEffect(() => {
    const bio = (window as any).Capacitor?.Plugins?.NativeBiometric;
    if (!(window as any).Capacitor?.isNativePlatform?.() || !bio) return;
    bio.isAvailable({ useFallback: true }).then((r: any) => setDispo(!!r?.isAvailable)).catch(() => {});
    try { setActif(localStorage.getItem("dealbus_verrou") === "1"); } catch { /* stockage indisponible */ }
  }, []);

  async function basculer() {
    const bio = (window as any).Capacitor?.Plugins?.NativeBiometric;
    if (!bio) return;
    if (!actif) {
      // On vérifie une fois que la personne peut bien se déverrouiller avant d'activer
      try { await bio.verifyIdentity({ reason: "Activer le verrouillage de DealBus", title: "DealBus", useFallback: true }); } catch { return; }
    }
    try { localStorage.setItem("dealbus_verrou", actif ? "0" : "1"); } catch { return; }
    setActif(!actif);
  }

  if (!dispo) return null;
  return (
    <nav className="groupe" aria-label="Sécurité">
      <button type="button" className="rang" onClick={basculer} role="switch" aria-checked={actif}>
        <span className="ic"><Ic n="cadenas" /></span>
        <b>Verrouillage par Face ID ou empreinte</b>
        <span className={`inter ${actif ? "" : "off"}`} />
      </button>
    </nav>
  );
}
