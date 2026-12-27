import Link from "next/link";
import { Vide } from "../../ui";
import { exigerAdmin } from "../garde";
import { Chiffre, leJour } from "../commun";
import { Action } from "../actions";

export const metadata = { title: "Avis", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Avis laissés par les clients. Supprimer un avis recalcule la note du transporteur.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminAvis({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "tous" } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/avis");
  const { data } = await db.from("avis").select("*, transporteur:transporteurs(id, raison_sociale)").order("created_at", { ascending: false }).limit(200);
  const A = (data ?? []) as any[];
  const bas = A.filter((a) => Number(a.note) <= 3);
  const liste = vue === "bas" ? bas : A;
  const moyenne = A.length ? (A.reduce((s, a) => s + Number(a.note), 0) / A.length).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : "";

  return (
    <main className="corps">
      {A.length > 0 && <div className="groupe"><Chiffre a="Avis publiés" b={A.length} /><Chiffre a="Note moyenne" b={`${moyenne} / 5`} /></div>}
      <div className="onglets">
        <Link href="/app/admin/avis" className={vue !== "bas" ? "on" : ""}>Tous · {A.length}</Link>
        <Link href="/app/admin/avis?vue=bas" className={vue === "bas" ? "on" : ""}>3 étoiles et moins · {bas.length}</Link>
      </div>
      {liste.map((a) => (
        <div key={a.id} className="bloc">
          <div className="ligne"><span className="etoiles" aria-label={`${a.note} sur 5`}>{"★".repeat(a.note)}{"☆".repeat(5 - a.note)}</span><span className="s">{leJour(a.created_at)}</span></div>
          {a.transporteur ? <Link href={`/app/admin/transporteurs/${a.transporteur.id}`} className="t">{a.transporteur.raison_sociale}</Link> : <span className="t">Transporteur supprimé</span>}
          {a.commentaire ? <span className="s">« {a.commentaire} »</span> : <span className="s">Sans commentaire.</span>}
          <Action url="/admin/pilotage" corps={{ entity: "avis", id: a.id, action: "supprimer" }} libelle="Supprimer l'avis" classe="btn clair" confirmer="Supprimer cet avis ? La note du transporteur sera recalculée." />
        </div>
      ))}
      {!liste.length && <Vide titre="Aucun avis" texte="Rien dans cette liste." />}
    </main>
  );
}
