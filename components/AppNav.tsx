"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "./Logo";
import { FEATURES } from "@/lib/features";

// Barre de menu flottante du « mode appli » (coque App Store / Google Play).
// Elle n'apparaît que lorsque le mode appli est actif : après un passage par /app
// (mémorisé sur l'appareil) ou dans la coque native, reconnue à son agent utilisateur.
// Sur le site ouvert dans un navigateur, rien ne change.
// Comportement : taille normale à l'arrêt, petite taille quand on descend, retour à la normale quand on remonte.

export const CLE_MODE_APP = "dealbus_app";
const CLE_NAV = "dealbus_nav"; // cache tenu par components/Nav.tsx : { n: nom, r: rôle }

type Onglet = { href: string; label: string; icone: "maison" | "liste" | "prix" | "envoi" | "retour" | "missions" | "confreres" | "compte"; exact?: boolean };

const CLIENT: Onglet[] = [
  { href: "/app", label: "Accueil", icone: "maison", exact: true },
  { href: "/app/demandes", label: "Mes demandes", icone: "liste" },
  ...(FEATURES.retours ? [{ href: "/app/retours", label: "Retours à vide", icone: "prix" } as Onglet] : []),
  { href: "/app/compte", label: "Mon compte", icone: "compte" },
];
const PRO: Onglet[] = [
  { href: "/app/pro", label: "Demandes", icone: "liste", exact: true },
  { href: "/app/pro/offres", label: "Mes offres", icone: "envoi" },
  ...(FEATURES.retours ? [{ href: "/app/pro/retours", label: "Retours à vide", icone: "retour" } as Onglet] : []),
  // La bourse entre confrères prend la place des missions dans la barre ; les missions restent dans le menu du haut
  FEATURES.bourse ? { href: "/pro/bourse", label: "Bourse entre confrères", icone: "confreres" } : { href: "/pro/missions", label: "Missions", icone: "missions" },
  { href: "/app/compte", label: "Mon compte", icone: "compte" },
];

function Icone({ nom }: { nom: Onglet["icone"] }) {
  const p = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {nom === "maison" && <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" {...p} />}
      {nom === "liste" && <path d="M5 6h14M5 12h14M5 18h9" {...p} />}
      {nom === "prix" && (<><path d="M4 5h8l8 8-7 7-9-9z" {...p} /><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" /></>)}
      {nom === "envoi" && <path d="M4 12l16-7-6 15-3-6z" {...p} />}
      {nom === "retour" && (<><path d="M20 8H8a4 4 0 0 0 0 8h8" {...p} /><path d="M13 13l3 3-3 3" {...p} /></>)}
      {nom === "compte" && (<><circle cx="12" cy="8" r="4" {...p} /><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5" {...p} /></>)}
      {nom === "confreres" && (<><circle cx="8" cy="9" r="3" {...p} /><circle cx="17" cy="9" r="3" {...p} /><path d="M2 19c1-3 3.5-4 6-4s5 1 6 4M14 15.5c3-1 6.5 0 8 3.5" {...p} /></>)}
      {nom === "missions" && (<><rect x="4" y="5" width="16" height="15" rx="3" {...p} /><path d="M4 10h16M9 3v4M15 3v4" {...p} /></>)}
    </svg>
  );
}

// Page du site → écran de l'appli
const ECRANS: Record<string, string> = {
  "/": "/app", "/mes-demandes": "/app/demandes", "/retours": "/app/retours",
  "/pro": "/app/pro", "/pro/offres": "/app/pro/offres", "/pro/retours": "/app/pro/retours",
};
// Titre affiché à droite de la barre du haut
const TITRES: [string, string][] = [
  ["/app/demandes", "Mes demandes"], ["/mes-demandes", "Ma demande"], ["/app/retours", "Prix fixes"], ["/app/alerte", "Alerte"],
  ["/app/compte", "Mon compte"], ["/demande", "Demande de devis"], ["/paiement", "Réservation"], ["/login", "Connexion"], ["/aide", "Aide"],
];

export function AppNav() {
  const chemin = usePathname();
  const router = useRouter();
  const [actif, setActif] = useState(false);
  const [compte, setCompte] = useState<{ nom: string | null; role: string | null }>({ nom: null, role: null });
  const [petit, setPetit] = useState(false);

  // Mode appli actif ? Lu avant le premier affichage pour éviter un saut.
  useLayoutEffect(() => {
    const lire = () => {
      let on = false;
      try { on = localStorage.getItem(CLE_MODE_APP) === "1"; } catch { /* stockage indisponible */ }
      if (!on && typeof navigator !== "undefined" && /DealBusApp/i.test(navigator.userAgent)) on = true;
      setActif(on);
    };
    lire();
    // La page /app prévient quand elle vient d'activer ou de quitter le mode appli
    window.addEventListener("dealbus-mode-app", lire);
    return () => window.removeEventListener("dealbus-mode-app", lire);
  }, []);

  // Nom et rôle : relus à chaque changement de page (connexion, déconnexion)
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CLE_NAV) ?? "null");
      setCompte({ nom: c?.n ?? null, role: c?.r ?? null });
    } catch { setCompte({ nom: null, role: null }); }
    setPetit(false);
  }, [chemin]);

  // Petite taille quand on descend, taille normale quand on remonte
  useEffect(() => {
    if (!actif) return;
    let y = window.scrollY;
    const surDefilement = () => {
      const n = window.scrollY;
      if (Math.abs(n - y) < 6) return;
      setPetit(n > y && n > 20);
      y = n;
    };
    window.addEventListener("scroll", surDefilement, { passive: true });
    return () => window.removeEventListener("scroll", surDefilement);
  }, [actif]);

  // L'habillage d'appli ne s'applique ni à l'administration ni à un compte administrateur
  const visible = actif && !chemin.startsWith("/admin") && compte.role !== "admin";
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("mode-app", visible);
    return () => document.documentElement.classList.remove("mode-app");
  }, [visible]);

  // En mode appli, les pages du site qui ont leur écran d'appli y renvoient.
  // « ?complet=1 » garde la page du site (messagerie, annulation, inscription).
  useEffect(() => {
    if (!visible || new URLSearchParams(window.location.search).has("complet")) return;
    const ecran = ECRANS[chemin] ?? (/^\/mes-demandes\/[^/]+$/.test(chemin) ? chemin.replace("/mes-demandes/", "/app/demandes/") : null);
    if (ecran) router.replace(ecran);
  }, [visible, chemin, router]);

  if (!visible) return null;

  const pro = compte.role === "transporteur" || chemin === "/pro" || chemin.startsWith("/pro/") || chemin.startsWith("/app/pro");
  const onglets = pro && compte.role === "transporteur" ? PRO : CLIENT;
  const courant = (o: Onglet) => (o.exact ? chemin === o.href : chemin === o.href || chemin.startsWith(o.href + "/"));
  const initiale = (compte.nom ?? "").trim().charAt(0).toUpperCase();

  // Barre du haut : logo sur les écrans principaux, « Retour » sur les autres
  const racine = onglets.some((o) => o.href === chemin);
  const prenom = (compte.nom ?? "").trim().split(/\s+/)[0] ?? "";

  return (
    <>
    <header className="app-barre">
      {racine || chemin === "/login"
        ? <Link href={pro && compte.role === "transporteur" ? "/app/pro" : "/app"} className="marque" aria-label="Accueil"><Logo size={24} /></Link>
        : <button type="button" onClick={() => router.back()}>‹ Retour</button>}
      {pro && compte.role === "transporteur"
        ? <span className="ruban">Espace pro</span>
        : <span className="droite">{chemin === "/app" ? (prenom ? `Bonjour ${prenom}` : "") : TITRES.find(([c]) => chemin.startsWith(c))?.[1] ?? ""}</span>}
    </header>
    <nav className={`app-nav${petit ? " app-nav-petit" : ""}`} aria-label="Menu de l'appli">
      {onglets.map((o) => {
        // Sans compte connecté, « Mon compte » mène à la connexion
        const href = o.icone === "compte" && !compte.nom ? "/login" : o.href;
        return (
          <Link key={o.href} href={href} aria-label={o.label} aria-current={courant(o) ? "page" : undefined}>
            {o.icone === "compte" && initiale ? <span className="app-nav-av">{initiale}</span> : <Icone nom={o.icone} />}
          </Link>
        );
      })}
    </nav>
    </>
  );
}
