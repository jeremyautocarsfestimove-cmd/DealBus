import Link from "next/link";
import { Trajet, Vide, jour } from "../../ui";
import { aTraiter, exigerAdmin, ilYA } from "../garde";
import { Action } from "../actions";

export const metadata = { title: "Litiges", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminLitiges({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/litiges");
  const [{ data: M }, { data: D }] = await Promise.all([
    db.from("missions").select("id, statut, client_confirmation, annulation_demandee_at, annulation_decision, annulation_decidee_at, annulation_demandee_role, annulation_motif, created_at, demande:demandes(depart_adresse, arrivee_adresse, date_aller), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo)")
      .or("statut.in.(annulee,litige),annulation_demandee_at.not.is.null").order("created_at", { ascending: false }),
    db.from("demandes").select("id, depart_adresse, arrivee_adresse, date_aller, annulation_demandee_at, annulation_decision, annulation_decidee_at").not("annulation_demandee_at", "is", null).order("annulation_demandee_at", { ascending: false }),
  ]);
  const missions = (M ?? []) as any[], demandes = (D ?? []) as any[];
  const mAttente = missions.filter(aTraiter), dAttente = demandes.filter((d) => !d.annulation_decision);
  const mFaits = missions.filter((m) => !aTraiter(m)), dFaits = demandes.filter((d) => d.annulation_decision);
  const traites = vue === "traites";
  const de = (m: any) => m.demande?.depart_adresse ?? m.retour?.depart_adresse ?? "", vers = (m: any) => m.demande?.arrivee_adresse ?? m.retour?.arrivee_adresse ?? "";
  const date = (m: any) => m.demande?.date_aller ?? m.retour?.date_dispo;
  const nbAttente = mAttente.length + dAttente.length, nbFaits = mFaits.length + dFaits.length;

  return (
    <>
      <div className="titre-page"><h1>Litiges</h1></div>
      <main className="corps">
        <div className="onglets">
          <Link href="/app/admin/litiges" className={traites ? "" : "on"}>À traiter · {nbAttente}</Link>
          <Link href="/app/admin/litiges?vue=traites" className={traites ? "on" : ""}>Traités · {nbFaits}</Link>
        </div>

        {!traites && mAttente.map((m) => {
          const demandee = m.annulation_demandee_at && !m.annulation_decision && m.statut === "a_venir";
          return (
            <section key={m.id} className="bloc fort">
              <div className="ligne"><span className="pu or">{demandee ? "Annulation demandée" : m.statut === "litige" ? "Litige" : "Annulation à confirmer"}</span><span className="s">{ilYA(m.annulation_demandee_at ?? m.created_at)}</span></div>
              <Trajet de={de(m)} vers={vers(m)} />
              <span className="s">{date(m) ? jour(String(date(m))) : ""}{m.annulation_demandee_role ? ` · demandée par le ${m.annulation_demandee_role === "client" ? "client" : "transporteur"}` : ""}</span>
              {demandee ? <Link href={`/app/admin/litiges/mission/${m.id}`} className="btn">Traiter le dossier</Link> : (
                <>
                  <Action url="/admin/pilotage" corps={{ entity: "mission", id: m.id, action: "resoudre_realisee" }} libelle="Le trajet a été réalisé" confirmer="Confirmer que le trajet a bien eu lieu ? La mission est rétablie." />
                  <Action url="/admin/pilotage" corps={{ entity: "mission", id: m.id, action: "resoudre_annulation" }} libelle="Confirmer l'annulation" classe="btn clair" confirmer="Confirmer que la mission est bien annulée ?" />
                </>
              )}
            </section>
          );
        })}
        {!traites && dAttente.map((d) => (
          <section key={d.id} className="bloc fort">
            <div className="ligne"><span className="pu or">Annulation demandée</span><span className="s">{ilYA(d.annulation_demandee_at)}</span></div>
            <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
            <span className="s">{jour(String(d.date_aller))} · demande avec offres, demandée par le client</span>
            <Link href={`/app/admin/litiges/demande/${d.id}`} className="btn">Traiter le dossier</Link>
          </section>
        ))}
        {!traites && !nbAttente && <Vide titre="Aucun dossier à traiter" texte="Les demandes d'annulation et les litiges apparaissent ici." />}

        {traites && [...mFaits.map((m) => ({ id: m.id, de: de(m), vers: vers(m), decision: m.annulation_decision, statut: m.statut, quand: m.annulation_decidee_at ?? m.created_at })),
          ...dFaits.map((d) => ({ id: d.id, de: d.depart_adresse, vers: d.arrivee_adresse, decision: d.annulation_decision, statut: "", quand: d.annulation_decidee_at }))]
          .sort((a, b) => String(b.quand).localeCompare(String(a.quand))).map((x) => (
            <section key={x.id} className="bloc">
              <div className="ligne"><span className={`pu ${x.decision === "validee" || x.statut === "annulee" ? "vert" : "bleu"}`}>{x.decision === "validee" ? "Annulation validée" : x.decision === "refusee" ? "Annulation refusée" : x.statut === "annulee" ? "Annulation confirmée" : "Classé"}</span><span className="s">{x.quand ? new Date(x.quand).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : ""}</span></div>
              <Trajet de={x.de} vers={x.vers} />
            </section>
          ))}
        {traites && !nbFaits && <p className="s c">Aucun dossier traité.</p>}
      </main>
    </>
  );
}
