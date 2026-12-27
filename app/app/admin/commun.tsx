import Link from "next/link";

// Éléments partagés par les écrans d'administration de l'appli.

// Bascule à deux choix en haut d'un écran (Transporteurs | Clients, Demandes | Missions…)
export function Bascule({ choix, actif }: { choix: [string, string][]; actif: string }) {
  return (
    <div className="role">
      {choix.map(([href, nom]) => <Link key={href} href={href} className={href === actif ? "on" : ""}>{nom}</Link>)}
    </div>
  );
}

export const quand = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
export const leJour = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" }) : "");

// Ligne « libellé : valeur » d'un bloc de chiffres
export function Chiffre({ a, b, alerte }: { a: string; b: string | number; alerte?: boolean }) {
  return <div className="rang nb"><b>{a}</b><small className={alerte ? "alerte-t" : ""}>{b}</small><span /></div>;
}
