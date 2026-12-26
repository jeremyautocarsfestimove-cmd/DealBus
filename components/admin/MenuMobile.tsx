"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import "./menu-mobile.css";

// Navigation de l'administration sur téléphone et tablette (maquettes de l'appli) :
// menu flottant sur les cinq écrans principaux, barre avec retour sur les autres.
const ONGLETS: { href: string; label: string; trace: React.ReactNode }[] = [
  { href: "/admin", label: "Tableau de bord", trace: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /> },
  { href: "/admin/transporteurs", label: "Transporteurs", trace: <><rect x="4" y="4" width="16" height="13" rx="3" /><path d="M4 11h16M8 20v-3M16 20v-3" /></> },
  { href: "/admin/demandes", label: "Demandes", trace: <path d="M5 6h14M5 12h14M5 18h9" /> },
  { href: "/admin/litiges", label: "Litiges", trace: <path d="M12 4l9 15H3zM12 10v4M12 17v.1" /> },
  { href: "/admin/plus", label: "Plus", trace: <><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></> },
];
// Titre de la barre et écran de retour par défaut
const ECRANS: [string, string, string][] = [
  ["/admin/transporteurs/", "Dossier transporteur", "/admin/transporteurs"],
  ["/admin/demandes/", "Demande", "/admin/demandes"],
  ["/admin/litiges/", "Annulation demandée", "/admin/litiges"],
  ["/admin/clients/", "Client", "/admin/clients"],
  ["/admin/facturation", "Facturation", "/admin/plus"],
  ["/admin/messagerie", "Messagerie", "/admin/plus"],
  ["/admin/support", "Support", "/admin/plus"],
  ["/admin/clients", "Clients", "/admin/plus"],
  ["/admin/missions", "Missions", "/admin/plus"],
  ["/admin/retours", "Retours à vide", "/admin/plus"],
  ["/admin/avis", "Avis", "/admin/plus"],
  ["/admin/prospection-clients", "Prospection clients", "/admin/plus"],
  ["/admin/prospection", "Prospection transporteurs", "/admin/plus"],
  ["/admin/reseaux", "Réseaux sociaux", "/admin/plus"],
  ["/admin/parametres", "Paramètres", "/admin/plus"],
];

export function MenuMobile() {
  // Écrans servis par réécriture : on raisonne toujours sur l'adresse publique /admin…
  const chemin = (usePathname() ?? "").replace(/^\/admin-mobile/, "/admin");
  const router = useRouter();
  const [petit, setPetit] = useState(false);

  // Petite taille quand on descend, taille normale quand on remonte
  useEffect(() => {
    let y = window.scrollY;
    const defile = () => {
      const n = window.scrollY;
      if (Math.abs(n - y) < 6) return;
      setPetit(n > y && n > 20);
      y = n;
    };
    window.addEventListener("scroll", defile, { passive: true });
    return () => window.removeEventListener("scroll", defile);
  }, []);
  useEffect(() => setPetit(false), [chemin]);

  if (!ONGLETS.some((o) => o.href === chemin)) {
    const [, titre, retour] = ECRANS.find(([c]) => chemin.startsWith(c)) ?? ["", "Administration", "/admin"];
    return (
      <header className="amob-barre lg:hidden">
        <button type="button" aria-label="Retour" onClick={() => (window.history.length > 1 ? router.back() : router.push(retour))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <b>{titre}</b>
        <span />
      </header>
    );
  }
  return (
    <nav className={`amob-menu lg:hidden${petit ? " amob-petit" : ""}`} aria-label="Navigation de l'administration">
      {ONGLETS.map((o) => (
        <Link key={o.href} href={o.href} aria-label={o.label} aria-current={o.href === chemin ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{o.trace}</svg>
        </Link>
      ))}
    </nav>
  );
}
