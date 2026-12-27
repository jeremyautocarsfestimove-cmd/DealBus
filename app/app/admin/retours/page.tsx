import Link from "next/link";
import { euros } from "@/lib/frais";
import { ville } from "@/lib/pro";
import { Trajet, Vide, jour, pluriel } from "../../ui";
import { exigerAdmin } from "../garde";
import { Action } from "../actions";

export const metadata = { title: "Retours à vide", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Annonces de retours à vide publiées par les transporteurs, avec le retrait d'une annonce.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminRetours({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "ligne" } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/retours");
  const { data } = await db.from("retours_vide").select("*, transporteur:transporteurs(id, raison_sociale)").order("date_dispo", { ascending: false }).limit(200);
  const R = (data ?? []) as any[];
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const enLigne = (r: any) => ["publie", "demande_recue"].includes(r.statut) && String(r.date_dispo).slice(0, 10) >= aujourdhui;
  const ligne = R.filter(enLigne).reverse(), autres = R.filter((r) => !enLigne(r));
  const liste = vue === "autres" ? autres : ligne;
  const etat = (r: any) => (enLigne(r) ? (r.statut === "demande_recue" ? "Demande reçue" : "En ligne") : r.statut === "reserve" ? "Réservé" : r.statut === "annule" ? "Retiré" : ["publie", "demande_recue"].includes(r.statut) ? "Date passée" : String(r.statut));

  return (
    <main className="corps">
      <div className="onglets">
        <Link href="/app/admin/retours" className={vue !== "autres" ? "on" : ""}>En ligne · {ligne.length}</Link>
        <Link href="/app/admin/retours?vue=autres" className={vue === "autres" ? "on" : ""}>Passés, retirés · {autres.length}</Link>
      </div>
      {liste.map((r) => (
        <div key={r.id} className="bloc">
          <div className="ligne"><span className={`pu ${enLigne(r) ? (r.statut === "demande_recue" ? "or" : "vert") : "bleu"}`}>{etat(r)}</span><span className="px">{euros(Number(r.prix_fixe))}</span></div>
          <Trajet de={ville(r.depart_adresse)} vers={ville(r.arrivee_adresse)} />
          <span className="s">{jour(String(r.date_dispo).slice(0, 10))} · {pluriel(r.places, "place")}{r.transporteur ? <> · <Link href={`/app/admin/transporteurs/${r.transporteur.id}`} className="voir">{r.transporteur.raison_sociale}</Link></> : ""}</span>
          {enLigne(r) && <Action url="/admin/pilotage" corps={{ entity: "retour", id: r.id, action: "retirer" }} libelle="Retirer l'annonce" classe="btn clair" confirmer="Retirer cette annonce de la liste publique ?" />}
        </div>
      ))}
      {!liste.length && <Vide titre="Aucun retour à vide" texte={vue === "autres" ? "Rien dans cette liste." : "Aucune annonce en ligne pour l'instant."} />}
    </main>
  );
}
