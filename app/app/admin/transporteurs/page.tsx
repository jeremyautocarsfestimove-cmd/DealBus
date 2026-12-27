import Link from "next/link";
import { initiales } from "@/lib/pro";
import { Ic, Vide } from "../../ui";
import { exigerAdmin, ilYA } from "../garde";
import { Bascule } from "../commun";

export const metadata = { title: "Transporteurs", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminTransporteurs({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "attente" } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/transporteurs");
  const { data } = await db.from("transporteurs").select("id, raison_sociale, departement_siege, statut, created_at, note_moyenne, nb_missions, vehicules(id)").order("created_at", { ascending: false });
  const T = (data ?? []) as any[];
  const par = (s: string) => T.filter((t) => t.statut === s);
  const attente = par("en_attente"), valides = par("valide"), suspendus = par("suspendu");
  const liste = vue === "valides" ? valides : vue === "suspendus" ? suspendus : attente;
  const ETAT: Record<string, [string, string]> = { en_attente: ["À valider", "or"], valide: ["Validé", "vert"], suspendu: ["Suspendu", "bleu"] };

  return (
    <>
      <div className="titre-page"><h1>Comptes</h1></div>
      <main className="corps">
        <Bascule choix={[["/app/admin/transporteurs", "Transporteurs"], ["/app/admin/clients", "Clients"]]} actif="/app/admin/transporteurs" />
        <div className="onglets">
          <Link href="/app/admin/transporteurs" className={vue === "attente" ? "on" : ""}>À valider · {attente.length}</Link>
          <Link href="/app/admin/transporteurs?vue=valides" className={vue === "valides" ? "on" : ""}>Validés · {valides.length}</Link>
          <Link href="/app/admin/transporteurs?vue=suspendus" className={vue === "suspendus" ? "on" : ""}>Suspendus · {suspendus.length}</Link>
        </div>
        {liste.map((t) => {
          const [nom, cls] = ETAT[t.statut] ?? [t.statut, "bleu"];
          return (
            <Link key={t.id} href={`/app/admin/transporteurs/${t.id}`} className="bloc">
              <div className="offre-t"><span className="av">{initiales(t.raison_sociale ?? "T")}</span><span className="g"><b>{t.raison_sociale}</b><span className="s">Département {String(t.departement_siege ?? "").trim() || "non indiqué"}</span></span><span className={`pu ${cls}`}>{nom}</span></div>
              <div className="bas-t">
                <span className="s">{t.statut === "en_attente" ? `Inscrit ${ilYA(t.created_at).toLowerCase()}` : [`${(t.vehicules ?? []).length} véhicules`, `${t.nb_missions ?? 0} missions`, t.note_moyenne ? `★ ${String(t.note_moyenne).replace(".", ",")}` : ""].filter(Boolean).join(" · ")}</span>
                {t.statut === "en_attente" ? <span className="mini">Examiner</span> : <Ic n="droite" className="ch2" />}
              </div>
            </Link>
          );
        })}
        {!liste.length && <Vide titre={vue === "attente" ? "Aucun dossier à valider" : "Aucun transporteur"} texte={vue === "attente" ? "Les nouvelles inscriptions apparaissent ici." : "Rien dans cette liste."} />}
      </main>
    </>
  );
}
