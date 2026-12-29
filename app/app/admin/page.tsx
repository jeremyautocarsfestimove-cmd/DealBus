import Link from "next/link";
import { LogoDealbus } from "../logo";
import { Cloche } from "../cloche";
import { euros } from "@/lib/frais";
import { ville } from "@/lib/pro";
import { Ic, pluriel } from "../ui";
import { aTraiter, exigerAdmin, ilYA } from "./garde";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Tableau de bord de l'administration (maquette validée) : à traiter, cette semaine, dernière activité.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdmin() {
  const { db, nom } = await exigerAdmin();
  const semaine = new Date(Date.now() - 7 * 86400000).toISOString();
  const il48h = Date.now() - 48 * 3600000;
  const [{ data: T }, { data: D }, { data: M }, { count: support }, { data: O }] = await Promise.all([
    db.from("transporteurs").select("id, raison_sociale, departement_siege, statut, created_at"),
    db.from("demandes").select("id, statut, depart_adresse, arrivee_adresse, passagers, created_at, relance_transporteurs_le, annulation_demandee_at, annulation_decision"),
    db.from("missions").select("id, statut, created_at, frais_client_ttc, client_confirmation, annulation_demandee_at, annulation_decision, demande:demandes(depart_adresse, arrivee_adresse)"),
    db.from("support_messages").select("id", { count: "exact", head: true }).eq("auteur", "user").is("lu_le", null),
    db.from("offres").select("demande_id, created_at"),
  ]);
  const t = (T ?? []) as any[], d = (D ?? []) as any[], m = (M ?? []) as any[], o = (O ?? []) as any[];
  const avecOffre = new Set(o.map((x) => x.demande_id));
  const aValider = t.filter((x) => x.statut === "en_attente").length;
  const litiges = m.filter(aTraiter).length + d.filter((x) => x.annulation_demandee_at && !x.annulation_decision).length;
  const sansOffre = d.filter((x) => x.statut === "ouverte" && !avecOffre.has(x.id) && new Date(x.created_at).getTime() < il48h && !(x.relance_transporteurs_le && new Date(x.relance_transporteurs_le).getTime() > il48h)).length;
  const total = aValider + litiges + (support ?? 0) + sansOffre;
  const recent = (l: any[]) => l.filter((x) => x.created_at >= semaine);
  const frais = recent(m).reduce((s, x) => s + Number(x.frais_client_ttc ?? 0), 0);

  const activite = [
    ...m.map((x) => ({ q: x.created_at, c: "v", titre: x.frais_client_ttc ? "Réservation payée" : "Réservation", texte: x.demande ? `${ville(x.demande.depart_adresse)} → ${ville(x.demande.arrivee_adresse)}${x.frais_client_ttc ? ` · ${euros(Number(x.frais_client_ttc))} de frais` : ""}` : "Retour à vide" })),
    ...d.map((x) => ({ q: x.created_at, c: "", titre: "Nouvelle demande", texte: `${ville(x.depart_adresse)} → ${ville(x.arrivee_adresse)} · ${x.passagers} passagers` })),
    ...t.map((x) => ({ q: x.created_at, c: "o", titre: "Inscription transporteur", texte: `${x.raison_sociale}${x.departement_siege ? ` (${String(x.departement_siege).trim()})` : ""}` })),
  ].sort((a, b) => String(b.q).localeCompare(String(a.q))).slice(0, 5);

  const Ligne = ({ href, titre, valeur, alerte }: { href?: string; titre: string; valeur: string | number; alerte?: boolean }) => {
    const contenu = <><b>{titre}</b><small className={alerte ? "alerte-t" : ""}>{valeur}</small>{href ? <Ic n="droite" className="ch" /> : <span />}</>;
    return href ? <Link href={href} className="rang nb">{contenu}</Link> : <div className="rang nb">{contenu}</div>;
  };

  return (
    <>
      <header className="hero">
        <div className="ligne"><div className="marque"><LogoDealbus className="o-lg" /><span className="pro">Admin</span></div><Cloche /></div>
        <h1>Bonjour{nom ? ` ${nom.split(" ")[0]}` : ""}</h1>
        <p className="point">{total ? <><b>{pluriel(total, "point")}</b> à traiter aujourd&apos;hui.</> : "Rien à traiter pour le moment."}</p>
      </header>
      <main className="corps">
        <h2>À traiter</h2>
        <div className="groupe">
          <Ligne href="/app/admin/transporteurs" titre="Transporteurs à valider" valeur={aValider} alerte={aValider > 0} />
          <Ligne href="/app/admin/litiges" titre="Litiges et annulations" valeur={litiges} alerte={litiges > 0} />
          <Ligne href="/app/admin/messages" titre="Messages au support" valeur={support ?? 0} alerte={(support ?? 0) > 0} />
          <Ligne href="/app/admin/demandes" titre="Demandes sans offre depuis 48 h" valeur={sansOffre} alerte={sansOffre > 0} />
        </div>
        <h2>Cette semaine</h2>
        <div className="groupe">
          <Ligne href="/app/admin/demandes" titre="Demandes reçues" valeur={recent(d).length} />
          <Ligne titre="Offres envoyées" valeur={recent(o).length} />
          <Ligne href="/app/admin/demandes?vue=reservees" titre="Réservations" valeur={recent(m).length} />
          <Ligne href="/app/admin/facturation" titre="Frais de service encaissés" valeur={euros(frais)} />
          <Ligne href="/app/admin/transporteurs" titre="Nouveaux transporteurs" valeur={recent(t).length} />
        </div>
        <h2>Dernière activité</h2>
        <div className="groupe">
          {activite.map((a, i) => <div key={i} className="fil"><i className={a.c} /><span><b>{a.titre}</b><br />{a.texte}<small>{ilYA(a.q)}</small></span></div>)}
          {!activite.length && <p className="s">Aucune activité.</p>}
        </div>
      </main>
    </>
  );
}
