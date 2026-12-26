import Link from "next/link";
import { euros } from "@/lib/euros";
import { missionsAFacturer } from "@/lib/facturation";
import { Rang, Vide } from "../ui";
import { exigerAdmin } from "../garde";
import { Action } from "../actions";

export const metadata = { title: "Facturation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Facturation du mois (maquette validée) : frais encaissés, commissions, factures en retard.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminFacturation({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "retard" } = await searchParams;
  const { db } = await exigerAdmin("/admin/facturation");
  const maintenant = new Date();
  const debut = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1).toISOString();
  const [{ data: F }, { data: M }, dues] = await Promise.all([
    db.from("factures").select("id, numero, statut, emise_le, montant_ttc, date_transport, transporteur:transporteurs(raison_sociale, departement_siege)").order("emise_le", { ascending: false }).limit(300),
    db.from("missions").select("frais_client_ttc").gte("created_at", debut),
    missionsAFacturer(),
  ]);
  const factures = (F ?? []) as any[], missions = (M ?? []) as any[];
  const jours = (f: any) => Math.floor((Date.now() - new Date(f.emise_le).getTime()) / 86400000);
  const emises = factures.filter((f) => f.statut === "emise");
  const retard = emises.filter((f) => jours(f) > 15);
  const payees = factures.filter((f) => f.statut === "payee");
  const liste = vue === "emises" ? emises : vue === "payees" ? payees : retard;
  const frais = missions.reduce((s, m) => s + Number(m.frais_client_ttc ?? 0), 0);
  const commissions = dues.reduce((s, m) => s + m.commissionTtc, 0);
  const mois = maintenant.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const Ligne = ({ a, b, alerte }: { a: string; b: string; alerte?: boolean }) => <div className="rang nb"><b>{a}</b><small className={alerte ? "alerte-t" : ""}>{b}</small><span /></div>;

  return (
    <main className="corps">
      <h1 className="q">{mois.charAt(0).toUpperCase() + mois.slice(1)}</h1>
      <div className="groupe">
        <Ligne a="Frais de service encaissés" b={euros(frais)} />
        <Ligne a="Commissions à facturer" b={euros(commissions)} />
        <Ligne a="Factures à encaisser" b={euros(emises.reduce((s, f) => s + Number(f.montant_ttc), 0))} />
        <Ligne a="Factures en retard" b={String(retard.length)} alerte={retard.length > 0} />
      </div>
      {dues.length > 0 && <Action url="/api/admin/facturation" corps={{ action: "emettre" }} libelle={`Émettre ${dues.length > 1 ? `les ${dues.length} factures` : "la facture"}`} confirmer={`Émettre et envoyer ${dues.length} facture${dues.length > 1 ? "s" : ""} avec Qonto ? Une facture émise ne se supprime pas.`} />}
      <div className="onglets">
        <Link href="/admin/facturation" className={vue === "retard" ? "on" : ""}>En retard · {retard.length}</Link>
        <Link href="/admin/facturation?vue=emises" className={vue === "emises" ? "on" : ""}>Émises</Link>
        <Link href="/admin/facturation?vue=payees" className={vue === "payees" ? "on" : ""}>Payées</Link>
      </div>
      {liste.map((f) => {
        const enRetard = f.statut === "emise" && jours(f) > 15;
        return (
          <section key={f.id} className="bloc">
            <div className="ligne"><span className={`pu ${enRetard ? "or" : f.statut === "payee" ? "vert" : "bleu"}`}>{enRetard ? "En retard" : f.statut === "payee" ? "Payée" : "Émise"}</span><span className="px">{euros(Number(f.montant_ttc))}</span></div>
            <span className="t">{f.transporteur?.raison_sociale ?? "Transporteur"}{f.transporteur?.departement_siege ? ` (${String(f.transporteur.departement_siege).trim()})` : ""}</span>
            <span className="s">{[f.numero ? `Facture ${f.numero}` : "", f.date_transport ? `transport du ${new Date(f.date_transport).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}` : "", enRetard ? `échue depuis ${jours(f) - 15} jours` : `émise il y a ${jours(f)} jours`].filter(Boolean).join(" · ")}</span>
            {f.statut === "emise" && <Action url="/api/admin/facturation" corps={{ action: "renvoyer", facture_id: f.id }} libelle="Relancer" classe="btn clair" confirmer="Renvoyer la facture au transporteur avec un rappel ?" />}
            {f.statut === "emise" && <Action url="/api/admin/facturation" corps={{ action: "payee", facture_id: f.id }} libelle="Marquer payée" classe="btn clair" confirmer="Marquer cette facture payée (aussi dans Qonto) ?" />}
          </section>
        );
      })}
      <div className="groupe"><Link href="/admin/facturation?complet=1" className="rang"><Rang icone="doc" titre="Synchronisation et test Qonto" /></Link></div>
      {!liste.length && <Vide titre={vue === "retard" ? "Aucune facture en retard" : "Aucune facture"} texte="Rien dans cette liste." />}
    </main>
  );
}
