"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import localFont from "next/font/local";
import { usePathname, useRouter } from "next/navigation";
import { LogoCouleur } from "@/components/Logo";
import { createClient } from "@/lib/supabase/client";
import "./menu-mobile.css";

// Lettres rondes, dans l'esprit du logo : titres de l'administration sur téléphone
const ronde = localFont({ src: "./polices/nunito-latin-wght-normal.woff2", weight: "200 1000", display: "swap" });

// Haut de l'administration sur téléphone et tablette : logo (écrans principaux) ou retour et titre
// (autres écrans), avec le menu à trois traits en haut à droite.
type Entree = { href: string; label: string; trace: React.ReactNode };
const PRINCIPAUX: Entree[] = [
  { href: "/admin", label: "Tableau de bord", trace: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /> },
  { href: "/admin/transporteurs", label: "Transporteurs", trace: <><rect x="4" y="4" width="16" height="13" rx="3" /><path d="M4 11h16M8 20v-3M16 20v-3" /></> },
  { href: "/admin/demandes", label: "Demandes", trace: <path d="M5 6h14M5 12h14M5 18h9" /> },
  { href: "/admin/litiges", label: "Litiges", trace: <path d="M12 4l9 15H3zM12 10v4M12 17v.1" /> },
];
const AUTRES: Entree[] = [
  { href: "/admin/clients", label: "Clients", trace: <><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5" /></> },
  { href: "/admin/facturation", label: "Facturation", trace: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" /> },
  { href: "/admin/support", label: "Support", trace: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17v.1" /></> },
  { href: "/admin/plus", label: "Tous les modules", trace: <><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></> },
];
const AVEC_LOGO = [...PRINCIPAUX.map((e) => e.href), "/admin/plus"];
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
  ["/admin/newsletter", "Newsletter", "/admin/plus"],
  ["/admin/reseaux", "Réseaux sociaux", "/admin/plus"],
  ["/admin/parametres", "Paramètres", "/admin/plus"],
];

export function MenuMobile() {
  // Écrans servis par réécriture : on raisonne toujours sur l'adresse publique /admin…
  const chemin = (usePathname() ?? "").replace(/^\/admin-mobile/, "/admin");
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => setOuvert(false), [chemin]);
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("keydown", touche);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", touche); document.body.style.overflow = ""; };
  }, [ouvert]);

  async function sortir() {
    await createClient().auth.signOut();
    try { localStorage.removeItem("dealbus_nav"); } catch { /* stockage indisponible */ }
    window.location.assign("/login");
  }

  const logo = AVEC_LOGO.includes(chemin);
  const [, titre, retour] = ECRANS.find(([c]) => chemin.startsWith(c)) ?? ["", "Administration", "/admin"];
  const courant = (e: Entree) => chemin === e.href || (e.href !== "/admin" && chemin.startsWith(e.href + "/"));
  const lien = (e: Entree) => (
    <li key={e.href}>
      <Link href={e.href} onClick={() => setOuvert(false)} aria-current={courant(e) ? "page" : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{e.trace}</svg>{e.label}
      </Link>
    </li>
  );

  return (
    <>
      <style>{`:root{--police-ronde:${ronde.style.fontFamily}}`}</style>
      <header className={`amob-haut lg:hidden${logo ? " amob-logo" : ""}`}>
        <div className="amob-ligne">
          {logo ? (
            <Link href="/admin" aria-label="Tableau de bord" className="amob-marque"><LogoCouleur className="h-[32px]" /></Link>
          ) : (
            <>
              <button type="button" className="amob-rond" aria-label="Retour" onClick={() => (window.history.length > 1 ? router.back() : router.push(retour))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
              <b>{titre}</b>
            </>
          )}
          <button type="button" className="amob-rond amob-trois" aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ouvert ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
        {ouvert && (
          <nav className="amob-panneau" aria-label="Menu de l'administration">
            <ul>{PRINCIPAUX.map(lien)}</ul>
            <ul>{AUTRES.map(lien)}</ul>
            <div className="amob-bas">
              <Link href="/">Voir le site</Link>
              <button type="button" onClick={sortir}>Se déconnecter</button>
            </div>
          </nav>
        )}
      </header>
      {ouvert && <button type="button" className="amob-voile lg:hidden" aria-label="Fermer le menu" onClick={() => setOuvert(false)} />}
    </>
  );
}
