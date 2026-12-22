import { initiales, ville } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { ORGANISMES } from "@/lib/assistant-demande";
import { Trajet, Vide, jour } from "../../../ui";
import { exigerAdmin, ilYA } from "../../garde";
import { Action } from "../../actions";

export const metadata = { title: "Demande", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ETAT: Record<string, string> = { envoyee: "Envoyée", consultee: "Consultée par le client", retenue: "Retenue", non_retenue: "Non retenue" };

// Une demande vue par l'administration (maquette validée) : le client, les offres avec les vrais noms, les relances.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminDemande({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await exigerAdmin(`/app/admin/demandes/${id}`);
  const { data } = await db.from("demandes").select("*, client:profiles(nom, telephone, email)").eq("id", id).maybeSingle();
  const d = data as any;
  if (!d) return <main className="corps"><Vide titre="Demande introuvable" texte="Elle n'existe plus." href="/app/admin/demandes" bouton="Revenir aux demandes" /></main>;
  const [{ data: O }, { data: mission }, { count: messages }] = await Promise.all([
    db.from("offres").select("id, transporteur_id, prix_ttc, statut, created_at").eq("demande_id", id).order("prix_ttc", { ascending: true }),
    db.from("missions").select("id, statut, prix_final, transporteur:transporteurs(raison_sociale)").eq("demande_id", id).maybeSingle() as any,
    db.from("messages").select("id", { count: "exact", head: true }).eq("demande_id", id),
  ]);
  const offres = (O ?? []) as any[];
  const { data: T } = offres.length ? await db.from("transporteurs").select("id, raison_sociale, departement_siege").in("id", offres.map((o) => o.transporteur_id)) : { data: [] as any[] };
  const nomT = (tid: string) => { const t = ((T ?? []) as any[]).find((x) => x.id === tid); return t ? `${t.raison_sociale}${t.departement_siege ? ` (${String(t.departement_siege).trim()})` : ""}` : "Transporteur"; };
  const tel = d.client?.telephone ? String(d.client.telephone).replace(/\s/g, "") : "";
  const organisme = ORGANISMES.find((o) => o.id === d.organisme)?.label.replace(/^Une? /, "");
  const type = d.type_trajet === "aller_simple" ? "aller simple" : d.type_trajet === "circuit" ? "circuit" : "aller-retour";
  const actives = offres.filter((o) => ["envoyee", "consultee"].includes(o.statut)).length;

  return (
    <>
      <div className="resume"><Trajet de={d.depart_adresse} vers={d.arrivee_adresse} /><span className="s">n° {d.numero} · {jour(String(d.date_aller))} · {d.passagers} passagers · {type}</span></div>
      <main className="corps">
        <section className="bloc">
          <div className="offre-t"><span className="av">{initiales(d.client?.nom ?? "Client")}</span><span className="g"><b>{d.client?.nom ?? "Client"}</b><span className="s">{[organisme, d.client?.email].filter(Boolean).join(" · ")}</span></span></div>
          <div className="duo">
            {tel ? <a href={`tel:${tel}`} className="btn clair">Appeler</a> : <span />}
            {d.client?.email ? <a href={`mailto:${d.client.email}`} className="btn clair">Écrire</a> : <span />}
          </div>
        </section>

        {mission && <section className="bloc fort"><span className="pu vert">{mission.statut === "annulee" ? "Réservation annulée" : "Réservée"}</span><span className="t">{mission.transporteur?.raison_sociale ?? "Transporteur"}</span><span className="s">{euros(Number(mission.prix_final))} · {ville(d.depart_adresse)} → {ville(d.arrivee_adresse)}</span></section>}

        <p className="lab">Offres reçues</p>
        {offres.length ? (
          <section className="bloc"><div className="recap">
            {offres.map((o) => <div key={o.id} className="ligne"><span>{nomT(o.transporteur_id)}<small>{ETAT[o.statut] ?? o.statut} · {ilYA(o.created_at).toLowerCase()}</small></span><b>{euros(Number(o.prix_ttc))}</b></div>)}
          </div></section>
        ) : <p className="s">Aucune offre pour le moment.</p>}
        <p className="s">{messages ?? 0} message{(messages ?? 0) > 1 ? "s" : ""} échangé{(messages ?? 0) > 1 ? "s" : ""} sur cette demande.{d.precisions ? ` Précisions du client : « ${d.precisions} »` : ""}</p>

        {d.statut === "ouverte" && !mission && (
          <>
            {actives > 0
              ? <Action url="/api/admin/relance-client" corps={{ demande_id: id }} libelle="Relancer le client" classe="btn clair" confirmer={`Envoyer un e-mail de rappel au client, qui a ${actives} offre${actives > 1 ? "s" : ""} en attente ?`} />
              : <Action url="/api/admin/relance-transporteurs" corps={{ demande_id: id }} libelle="Relancer les transporteurs" confirmer="Renvoyer cette demande aux transporteurs de la zone ?" />}
            <Action url="/admin/pilotage" corps={{ entity: "demande", id, action: "annuler" }} libelle="Clore la demande" classe="btn clair" confirmer="Clore cette demande ? Elle ne sera plus proposée aux transporteurs." apres="/app/admin/demandes" />
          </>
        )}
      </main>
    </>
  );
}
