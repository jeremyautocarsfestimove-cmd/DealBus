import Link from "next/link";
import { ville } from "@/lib/pro";

// Briques communes aux écrans de l'appli.
export const jour = (d: string | null | undefined) =>
  d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export function Trajet({ de, vers }: { de: string; vers: string }) {
  return <p className="appli-trajet">{ville(de)}<i>→</i>{ville(vers)}</p>;
}

export { EcranOk } from "./ok";

export function Vide({ titre, texte, href, bouton }: { titre: string; texte: string; href?: string; bouton?: string }) {
  return (
    <section className="appli-carte">
      <p className="appli-trajet">{titre}</p>
      <p className="appli-sous">{texte}</p>
      {href && bouton && <Link href={href} className="appli-btn">{bouton}</Link>}
    </section>
  );
}
