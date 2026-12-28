import Link from "next/link";
import { lireMaintenance } from "@/lib/maintenance";
import { FEATURES } from "@/lib/features";
import { Rang } from "../ui";
import { aTraiter, exigerAdmin } from "../garde";
import { Deconnexion, SiteOuvert } from "../actions";

export const metadata = { title: "Plus", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Plus » de l'administration (maquette validée). Les autres modules s'ouvrent dans le même habillage (voir admin.css).
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminPlus() {
  const { db } = await exigerAdmin("/admin/plus");
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ count: support }, { count: clients }, { data: M }, { count: retours }, { count: avis }, { data: F }, maintenance] = await Promise.all([
    db.from("support_messages").select("id", { count: "exact", head: true }).eq("auteur", "user").is("lu_le", null),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "client"),
    db.from("missions").select("statut, client_confirmation, annulation_demandee_at, annulation_decision"),
    db.from("retours_vide").select("id", { count: "exact", head: true }).in("statut", ["publie", "demande_recue"]).gte("date_dispo", aujourdhui),
    db.from("avis").select("id", { count: "exact", head: true }),
    db.from("factures").select("statut, emise_le"),
    lireMaintenance(true),
  ]);
  const missions = (M ?? []) as any[];
  const aVenir = missions.filter((m) => m.statut === "a_venir" && !aTraiter(m)).length;
  const retard = ((F ?? []) as any[]).filter((f) => f.statut === "emise" && Date.now() - new Date(f.emise_le).getTime() > 15 * 86400000).length;
  const site = (chemin: string) => `/admin/${chemin}`;

  return (
    <>
      <div className="titre-page"><h1>Plus</h1></div>
      <main className="corps">
        <div className="groupe">
          <Link href={site("messagerie")} className="rang"><Rang icone="envoi" titre="Messagerie" /></Link>
          <Link href={site("support")} className="rang"><Rang icone="aide" titre="Support" detail={support ? `${support} à traiter` : ""} /></Link>
        </div>
        <div className="groupe">
          <Link href={site("clients")} className="rang"><Rang icone="compte" titre="Clients" detail={String(clients ?? 0)} /></Link>
          <Link href={site("missions")} className="rang"><Rang icone="liste" titre="Missions" detail={`${aVenir} à venir`} /></Link>
          {FEATURES.retours && <Link href={site("retours")} className="rang"><Rang icone="retour" titre="Retours à vide" detail={`${retours ?? 0} en ligne`} /></Link>}
          <Link href={site("avis")} className="rang"><Rang icone="etoile" titre="Avis" detail={String(avis ?? 0)} /></Link>
        </div>
        <div className="groupe">
          <Link href="/admin/facturation" className="rang"><Rang icone="doc" titre="Facturation" detail={retard ? `${retard} en retard` : ""} /></Link>
          <Link href={site("prospection")} className="rang"><Rang icone="bus" titre="Prospection transporteurs" /></Link>
          <Link href={site("prospection-clients")} className="rang"><Rang icone="compte" titre="Prospection clients" /></Link>
          <Link href={site("newsletter")} className="rang"><Rang icone="envoi" titre="Newsletter" /></Link>
          <Link href={site("reseaux")} className="rang"><Rang icone="doc" titre="Réseaux sociaux" /></Link>
        </div>
        <div className="groupe">
          <SiteOuvert ouvert={!maintenance.actif} message={maintenance.message} retour={maintenance.retour} />
          <Link href={site("parametres")} className="rang"><Rang icone="cadenas" titre="Paramètres" /></Link>
          <Link href="/" className="rang"><Rang icone="oeil" titre="Voir le site" /></Link>
        </div>
        <Deconnexion />
      </main>
    </>
  );
}
