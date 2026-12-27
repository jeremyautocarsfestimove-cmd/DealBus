import Link from "next/link";
import { euros } from "@/lib/frais";
import { ville } from "@/lib/pro";
import { Trajet, Vide } from "../../ui";
import { exigerAdmin } from "../garde";
import { Bascule, Chiffre } from "../commun";

export const metadata = { title: "Missions", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Missions réservées, avec leur commission. Les annulations se traitent dans « Litiges », les factures dans « Facturation ».
const FACTURATION: Record<string, string> = { a_facturer: "commission à facturer", facturee: "commission facturée", payee: "commission encaissée" };

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminMissions({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "avenir" } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/missions");
  const { data } = await db.from("missions")
    .select("id, demande_id, statut, source, prix_final, commission_montant, commission_taux, facturation, created_at, demande:demandes(numero, depart_adresse, arrivee_adresse, date_aller), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo), transporteur:transporteurs(raison_sociale)")
    .order("created_at", { ascending: false }).limit(200);
  const M = (data ?? []) as any[];
  const souci = (m: any) => m.statut === "annulee" || m.statut === "litige";
  // À venir : de la date de départ la plus proche à la plus éloignée (sans date, à la fin)
  const dateDe = (m: any) => String(m.demande?.date_aller ?? m.retour?.date_dispo ?? "9999");
  const avenir = M.filter((m) => m.statut === "a_venir").sort((a, b) => dateDe(a).localeCompare(dateDe(b))), terminees = M.filter((m) => !souci(m) && m.statut !== "a_venir"), soucis = M.filter(souci);
  const liste = vue === "terminees" ? terminees : vue === "soucis" ? soucis : avenir;
  // Une mission annulée ne compte pas dans les commissions
  const somme = (f: string) => M.filter((m) => m.statut !== "annulee" && m.facturation === f).reduce((s, m) => s + Number(m.commission_montant), 0);
  const quand = (m: any) => { const d = m.demande?.date_aller ?? m.retour?.date_dispo; return d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : ""; };

  return (
    <>
      <div className="titre-page"><h1>Demandes</h1></div>
      <main className="corps">
        <Bascule choix={[["/app/admin/demandes", "Demandes"], ["/app/admin/missions", "Missions"]]} actif="/app/admin/missions" />
        <div className="groupe">
          <Chiffre a="Commissions à facturer" b={euros(somme("a_facturer"))} />
          <Chiffre a="Facturées, en attente" b={euros(somme("facturee"))} />
          <Chiffre a="Encaissées" b={euros(somme("payee"))} />
        </div>
        <div className="onglets">
          <Link href="/app/admin/missions" className={vue === "avenir" ? "on" : ""}>À venir · {avenir.length}</Link>
          <Link href="/app/admin/missions?vue=terminees" className={vue === "terminees" ? "on" : ""}>Terminées · {terminees.length}</Link>
          <Link href="/app/admin/missions?vue=soucis" className={vue === "soucis" ? "on" : ""}>Annulées · {soucis.length}</Link>
        </div>
        {liste.map((m) => {
          const t = m.demande ?? m.retour;
          return (
            <Link key={m.id} href={souci(m) ? "/app/admin/litiges" : m.demande_id ? `/app/admin/demandes/${m.demande_id}` : "/app/admin/facturation"} className="bloc">
              <div className="ligne"><span className={`pu ${souci(m) ? "or" : m.statut === "a_venir" ? "bleu" : "vert"}`}>{m.statut === "annulee" ? "Annulée" : m.statut === "litige" ? "Litige" : m.statut === "a_venir" ? "À venir" : "Terminée"}</span><span className="px">{euros(Number(m.prix_final))}</span></div>
              {t ? <Trajet de={ville(t.depart_adresse)} vers={ville(t.arrivee_adresse)} /> : <span className="t">Mission</span>}
              <span className="s">{[m.transporteur?.raison_sociale, quand(m), m.demande ? `demande n° ${m.demande.numero}` : "retour à vide"].filter(Boolean).join(" · ")}</span>
              <div className="bas-t"><span className="s">{m.statut === "annulee" ? "Pas de commission" : `${euros(Number(m.commission_montant))} (${Number(m.commission_taux)} %), ${FACTURATION[m.facturation] ?? m.facturation}`}</span></div>
            </Link>
          );
        })}
        {!liste.length && <Vide titre="Aucune mission" texte="Rien dans cette liste." />}
      </main>
    </>
  );
}
