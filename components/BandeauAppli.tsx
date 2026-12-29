"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { APP_STORE_URL } from "@/lib/appli";

// Bandeau « L'appli est sur l'App Store », en haut des pages publiques du site.
// Masqué dans l'appli elle-même, dans les espaces connectés, sur Android (pas encore publiée)
// et pour qui l'a fermé.
const CLE = "dealbus_bandeau_appli";
const HORS = ["/app", "/admin", "/admin-mobile", "/pro/", "/mes-demandes", "/compte", "/reponse", "/desinscription", "/maintenance", "/login", "/mot-de-passe-oublie", "/nouveau-mot-de-passe"];

export function BandeauAppli() {
  const chemin = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
    const natif = !!(window as any).Capacitor?.isNativePlatform?.();
    const android = /android/i.test(navigator.userAgent);
    let ferme = false;
    try { ferme = localStorage.getItem(CLE) === "1"; } catch { /* stockage indisponible */ }
    setVisible(!natif && !android && !ferme);
  }, []);

  if (!visible || HORS.some((p) => (p.endsWith("/") ? chemin.startsWith(p) : chemin === p || chemin.startsWith(`${p}/`)))) return null;

  const fermer = () => {
    try { localStorage.setItem(CLE, "1"); } catch { /* stockage indisponible */ }
    setVisible(false);
  };

  return (
    <div className="bg-[#12151B] text-[#F5F2EA]">
      <div className="max-w-6xl mx-auto flex items-center gap-3 px-4 py-2 text-[13px] leading-snug">
        <p className="flex-1 min-w-0">
          <strong className="font-semibold">L&apos;appli DealBus est sur l&apos;App Store.</strong>{" "}
          <span className="hidden sm:inline text-[#C9CCD2]">Vos devis d&apos;autocar et vos offres, sur votre iPhone.</span>
        </p>
        <span className="hidden md:inline-flex shrink-0 flex-col justify-center rounded-md border border-white/25 px-2.5 h-[34px] leading-none text-[#C9CCD2]">
          <span className="text-[9px] uppercase tracking-wider">Bientôt disponible</span>
          <span className="text-[12.5px] font-semibold text-[#F5F2EA] mt-0.5">sur Google Play</span>
        </span>
        <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Télécharger DealBus dans l'App Store" className="shrink-0 transition hover:opacity-90">
          {/* Badge officiel Apple, utilisé tel quel */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/app-store-fr.webp" alt="Télécharger dans l'App Store" width={108} height={34} className="block h-[34px] w-auto" />
        </a>
        <button type="button" onClick={fermer} aria-label="Fermer le bandeau"
                className="shrink-0 -mr-1 flex h-7 w-7 items-center justify-center rounded-full text-[#C9CCD2] hover:text-white hover:bg-white/10 transition">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  );
}
