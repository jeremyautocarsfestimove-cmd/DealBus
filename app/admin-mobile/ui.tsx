import Link from "next/link";
import { ville } from "@/lib/pro";

export { EcranOk, Ic, Suivi, Rang } from "./ok";

// Briques communes aux écrans de l'administration sur téléphone (côté serveur).
export const jour = (d: string | null | undefined) =>
  d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
export const jourCourt = (d: string | null | undefined) =>
  d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "";
export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const heure = (h: string | null | undefined) => (h ? String(h).slice(0, 5).replace(":", " h ").replace(" h 00", " h") : "");

export function Trajet({ de, vers }: { de: string; vers: string }) {
  return <span className="t">{ville(de)} <i>→</i> {ville(vers)}</span>;
}

export function Vide({ titre, texte, href, bouton }: { titre: string; texte: string; href?: string; bouton?: string }) {
  return (
    <section className="bloc vide">
      <span className="t">{titre}</span>
      <span className="s">{texte}</span>
      {href && bouton && <Link href={href} className="btn">{bouton}</Link>}
    </section>
  );
}
