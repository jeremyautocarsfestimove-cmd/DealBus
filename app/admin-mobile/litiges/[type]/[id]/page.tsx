import { redirect } from "next/navigation";
import { euros } from "@/lib/euros";
import { Trajet, jour } from "../../../ui";
import { exigerAdmin, ilYA } from "../../../garde";
import { Action } from "../../../actions";

export const metadata = { title: "Annulation demandée", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Dossier d'annulation (maquette validée) : le motif, les parties, puis valider ou refuser.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminLitige({ params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params;
  const { db } = await exigerAdmin("/admin/litiges");
  const mission = type === "mission";
  const { data } = mission
    ? await db.from("missions").select("id, statut, prix_final, frais_client_ttc, annulation_motif, annulation_demandee_at, annulation_decision, annulation_demandee_role, demande:demandes(depart_adresse, arrivee_adresse, date_aller, passagers), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo, places), transporteur_id, transporteur:transporteurs(raison_sociale), client:profiles!missions_client_id_fkey(nom, email, telephone)").eq("id", id).maybeSingle() as any
    : await db.from("demandes").select("id, statut, depart_adresse, arrivee_adresse, date_aller, passagers, annulation_motif, annulation_demandee_at, annulation_decision, client:profiles(nom, email, telephone)").eq("id", id).maybeSingle() as any;
  const x = data as any;
  if (!x || !x.annulation_demandee_at || x.annulation_decision) redirect("/admin/litiges");
  const { data: tp } = mission && x.transporteur_id ? await db.from("profiles").select("email").eq("id", x.transporteur_id).maybeSingle() : { data: null };

  const de = mission ? x.demande?.depart_adresse ?? x.retour?.depart_adresse ?? "" : x.depart_adresse;
  const vers = mission ? x.demande?.arrivee_adresse ?? x.retour?.arrivee_adresse ?? "" : x.arrivee_adresse;
  const date = mission ? x.demande?.date_aller ?? x.retour?.date_dispo : x.date_aller;
  const passagers = mission ? x.demande?.passagers ?? x.retour?.places : x.passagers;
  const jours = date ? Math.ceil((new Date(`${date}T00:00:00`).getTime() - Date.now()) / 86400000) : null;
  const par = mission ? (x.annulation_demandee_role === "client" ? "le client" : "le transporteur") : "le client";
  const entite = mission ? "mission" : "demande";

  return (
    <>
      <div className="resume"><Trajet de={de} vers={vers} /><span className="s">{[date ? jour(String(date)) : "", passagers ? `${passagers} passagers` : "", mission ? euros(Number(x.prix_final)) : ""].filter(Boolean).join(" · ")}</span></div>
      <main className="corps">
        <section className="bloc">
          <span className="lab2">Motif donné par {par}</span>
          <p className="motif">{x.annulation_motif || "Aucun motif saisi."}</p>
          <span className="s">Demandé {ilYA(x.annulation_demandee_at).toLowerCase()}{jours !== null ? `, soit ${jours} jour${jours > 1 ? "s" : ""} avant le départ` : ""}</span>
        </section>
        <section className="bloc"><div className="recap">
          <div className="ligne"><span>Client<small>{x.client?.nom ?? ""}</small></span><b>{x.client?.email ? <a href={`mailto:${x.client.email}`}>Écrire</a> : ""}</b></div>
          {mission && <div className="ligne"><span>Transporteur<small>{x.transporteur?.raison_sociale ?? ""}</small></span><b>{tp?.email ? <a href={`mailto:${tp.email}`}>Écrire</a> : ""}</b></div>}
          {mission && x.frais_client_ttc ? <div className="ligne"><span>Frais de service payés</span><b>{euros(Number(x.frais_client_ttc))}</b></div> : null}
          <div className="ligne tot"><span>Si l&apos;annulation est validée</span><span className="px">{mission ? "Mission annulée" : "Demande annulée"}</span></div>
        </div>
        <span className="s">{mission ? `${x.frais_client_ttc ? "Les frais de service ne sont pas remboursés. " : "Aucune commission n'est due. "}Le transport non réalisé se règle entre le client et le transporteur.` : "Les transporteurs qui ont répondu sont prévenus."}</span></section>
      </main>
      <div className="pied">
        <Action url="/admin/pilotage" corps={{ entity: entite, id, action: "valider_annulation" }} libelle="Valider l'annulation" confirmer={mission ? "Valider ? La mission est annulée et les deux parties sont prévenues." : "Valider ? La demande est annulée et les transporteurs sont prévenus."} apres="/admin/litiges" />
        <Action url="/admin/pilotage" corps={{ entity: entite, id, action: "refuser_annulation" }} libelle="Refuser" classe="btn clair" confirmer={mission ? "Refuser ? La mission reste prévue." : "Refuser ? La demande reste ouverte."} apres="/admin/litiges" />
      </div>
    </>
  );
}
