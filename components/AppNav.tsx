"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FEATURES } from "@/lib/features";

// Barre de menu flottante du « mode appli » (coque App Store / Google Play).
// Elle n'apparaît que lorsque le mode appli est actif : après un passage par /app
// (mémorisé sur l'appareil) ou dans la coque native, reconnue à son agent utilisateur.
// Sur le site ouvert dans un navigateur, rien ne change.
// Comportement : taille normale à l'arrêt, petite taille quand on descend, retour à la normale quand on remonte.

export const CLE_MODE_APP = "dealbus_app";
const CLE_NAV = "dealbus_nav"; // cache tenu par components/Nav.tsx : { n: nom, r: rôle }

type Onglet = { href: string; label: string; icone: "maison" | "liste" | "prix" | "envoi" | "retour" | "missions" | "confreres" | "compte" | "bus" | "alerte" | "plus"; exact?: boolean; aussi?: string };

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
  FEATURES.bourse ? { href: "/app/pro/bourse", label: "Bourse entre confrères", icone: "confreres" } : { href: "/app/pro/missions", label: "Missions", icone: "missions" },
  { href: "/app/compte", label: "Mon compte", icone: "compte" },
];

// Administration : seulement sur les écrans /app/admin, l'administration du site reste telle quelle
const ADMIN: Onglet[] = [
  { href: "/app/admin", label: "Tableau de bord", icone: "maison", exact: true },
  { href: "/app/admin/transporteurs", label: "Comptes", icone: "bus", aussi: "/app/admin/clients" },
  { href: "/app/admin/demandes", label: "Demandes", icone: "liste", aussi: "/app/admin/missions" },
  { href: "/app/admin/litiges", label: "Litiges", icone: "alerte" },
  { href: "/app/admin/plus", label: "Plus", icone: "plus" },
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
      {nom === "bus" && (<><rect x="4" y="4" width="16" height="13" rx="3" {...p} /><path d="M4 11h16M8 20v-3M16 20v-3" {...p} /></>)}
      {nom === "alerte" && (<><path d="M12 4l9 16H3z" {...p} /><path d="M12 10v4M12 17v.1" {...p} /></>)}
      {nom === "plus" && (<><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>)}
      {nom === "missions" && (<><rect x="4" y="5" width="16" height="15" rx="3" {...p} /><path d="M4 10h16M9 3v4M15 3v4" {...p} /></>)}
    </svg>
  );
}

// Page du site → écran de l'appli
const ECRANS: Record<string, string> = {
  "/": "/app", "/mes-demandes": "/app/demandes", "/retours": "/app/retours",
  "/pro": "/app/pro", "/pro/offres": "/app/pro/offres", "/pro/retours": "/app/pro/retours",
  "/pro/missions": "/app/pro/missions", "/pro/bourse": "/app/pro/bourse", "/pro/profil": "/app/pro/entreprise", "/pro/factures": "/app/pro/factures", "/pro/avis": "/app/pro/avis", "/compte": "/app/compte/informations", "/cgu": "/app/cgu",
};
// Écrans plein écran : ils ont leur propre barre, ni menu ni barre du haut
const PLEIN = ["/app/connexion", "/app/devis", "/app/pro/inscription"];
// Titre affiché à droite de la barre du haut
const TITRES: [string, string][] = [
  ["/app/admin/transporteurs/", "Dossier transporteur"], ["/app/admin/clients/", "Fiche client"], ["/app/admin/messages/", "Conversation"], ["/app/admin/retours", "Retours à vide"], ["/app/admin/avis", "Avis"], ["/app/admin/prospection", "Prospection"], ["/app/admin/demandes/", "Demande"], ["/app/admin/litiges/", "Annulation demandée"], ["/app/admin/facturation", "Facturation"],
  ["/app/demandes/", "Ma demande"], ["/app/pro/offre/", "Votre offre"], ["/app/pro/missions/", "Mission"], ["/app/pro/missions", "Missions"], ["/app/pro/entreprise", "Mon entreprise"],
  ["/app/pro/entreprise/zones", "Mes zones"], ["/app/pro/entreprise/vehicules", "Mes véhicules"], ["/app/pro/entreprise/depot", "Dépôt et tarifs"], ["/app/pro/entreprise/cgv", "Mes CGV"], ["/app/pro/entreprise/suppression", "Mon compte"],
  ["/app/cgu", "CGU"], ["/app/transporteurs", "Transporteurs"], ["/app/pro/factures", "Factures"], ["/app/pro/avis", "Avis clients"], ["/app/compte/informations", "Mes informations"],
  ["/app/pro/bourse/publier", "Confier une mission"], ["/app/pro/bourse/abonnement", "Abonnement"], ["/app/compte/supprimer", "Mon compte"], ["/mes-demandes", "Ma demande"], ["/app/alerte", "Nouvelle alerte"],
  ["/demande", "Demande de devis"], ["/paiement", "Réservation"], ["/login", "Connexion"], ["/aide", "Aide"], ["/compte", "Mes informations"], ["/cgu", "CGU"],
  ["/pro/leads", "Votre offre"], ["/pro/missions", "Missions"], ["/pro/factures", "Factures"], ["/pro/avis", "Avis clients"],
  ["/pro/profil", "Mon entreprise"], ["/pro/bourse", "Entre confrères"],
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
  const adminApp = chemin === "/app/admin" || chemin.startsWith("/app/admin/");
  const visible = actif && !chemin.startsWith("/admin") && (compte.role !== "admin" || adminApp);
  const proMode = compte.role === "transporteur";
  // Écran principal (un onglet du menu) ou écran secondaire (barre du haut avec « retour », pas de menu)
  const principal = (adminApp ? ADMIN : proMode ? PRO : CLIENT).some((o) => o.href === chemin || o.aussi === chemin);
  const plein = PLEIN.includes(chemin);
  useLayoutEffect(() => {
    const h = document.documentElement;
    h.classList.toggle("mode-app", visible);
    h.classList.toggle("app-sous", visible && !principal);
    h.classList.toggle("app-plein", visible && plein);
    return () => { h.classList.remove("mode-app"); h.classList.remove("app-sous"); h.classList.remove("app-plein"); };
  }, [visible, principal, plein]);

  // En mode appli, les pages du site qui ont leur écran d'appli y renvoient.
  // « ?complet=1 » garde la page du site (messagerie, annulation, inscription).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!visible || adminApp || q.has("complet")) return;
    // Connexion et demande de devis : l'écran de l'appli, en gardant les paramètres 
    if (chemin === "/login") { router.replace(`/app/connexion${q.size ? `?vue=connexion&${q}` : "?vue=connexion"}`); return; }
    if (chemin === "/demande") { router.replace(`/app/devis${q.size ? `?${q}` : ""}`); return; }
    const ecran = ECRANS[chemin]
      ?? (/^\/mes-demandes\/[^/]+$/.test(chemin) ? chemin.replace("/mes-demandes/", "/app/demandes/")
      : /^\/pro\/leads\/[^/]+$/.test(chemin) ? chemin.replace("/pro/leads/", "/app/pro/offre/")
      : /^\/pro\/missions\/[^/]+$/.test(chemin) ? chemin.replace("/pro/", "/app/pro/") : null);
    // Les paramètres suivent (retour de paiement Stripe, par exemple)
    if (ecran) router.replace(`${ecran}${q.size ? `?${q}` : ""}`);
  }, [visible, chemin, router]);

  if (!visible || plein) return null;

  const pro = compte.role === "transporteur" || chemin === "/pro" || chemin.startsWith("/pro/") || chemin.startsWith("/app/pro");
  const onglets = adminApp ? ADMIN : pro && compte.role === "transporteur" ? PRO : CLIENT;
  const courant = (o: Onglet) => (o.exact ? chemin === o.href : chemin === o.href || chemin.startsWith(o.href + "/") || (!!o.aussi && (chemin === o.aussi || chemin.startsWith(o.aussi + "/"))));
  const initiale = (compte.nom ?? "").trim().charAt(0).toUpperCase();

  const titre = chemin.endsWith("/messages") ? "Messages" : chemin.endsWith("/annuler") ? "Annulation" : chemin.endsWith("/gerer") ? "Ma demande" : chemin.endsWith("/detail") ? "La demande" : TITRES.find(([c]) => chemin.startsWith(c))?.[1] ?? "";

  // Dans l'administration, la flèche remonte d'un niveau (fiche → liste, module → menu « Plus »)
  // au lieu de rejouer un à un les onglets parcourus dans le module.
  const retour = () => {
    if (!adminApp) { router.back(); return; }
    const p = chemin.split("/");
    router.push(p.length > 4 ? (chemin === "/app/admin/messages/echange" ? "/app/admin/messages?vue=echanges" : p.slice(0, 4).join("/")) : "/app/admin/plus");
  };

  // Écran secondaire : barre du haut avec le retour et le titre, sans menu
  if (!principal) {
    return (
      <header className="app-barre">
        <button type="button" onClick={retour} aria-label="Retour">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <b>{titre}</b>
        <span />
      </header>
    );
  }

  return (
    <>
    <nav className={`app-nav${petit ? " app-nav-petit" : ""}`} aria-label="Menu de l'appli">
      {onglets.map((o) => {
        // Sans compte connecté, « Mon compte » mène à la connexion
        const href = o.icone === "compte" && !compte.nom ? "/app/connexion" : o.href;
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
