import Link from "next/link";
import { lireMaintenance } from "@/lib/maintenance";
import { FEATURES } from "@/lib/features";
import { Rang } from "../../ui";
import { exigerAdmin } from "../garde";
import { Deconnexion, SiteOuvert } from "../actions";
import { Notifs } from "../../notifs";

export const metadata = { title: "Plus", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Plus » de l'administration. Clients est dans « Transporteurs » (Comptes), Missions dans « Demandes ».
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminPlus() {
  const { db } = await exigerAdmin("/app/admin/plus");
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ count: support }, { count: retours }, { count: avis }, { data: F }, maintenance] = await Promise.all([
    db.from("support_messages").select("id", { count: "exact", head: true }).eq("auteur", "user").is("lu_le", null),
    db.from("retours_vide").select("id", { count: "exact", head: true }).in("statut", ["publie", "demande_recue"]).gte("date_dispo", aujourdhui),
    db.from("avis").select("id", { count: "exact", head: true }),
    db.from("factures").select("statut, emise_le"),
    lireMaintenance(true),
  ]);
  const retard = ((F ?? []) as any[]).filter((f) => f.statut === "emise" && Date.now() - new Date(f.emise_le).getTime() > 15 * 86400000).length;

  return (
    <>
      <div className="titre-page"><h1>Plus</h1></div>
      <main className="corps">
        <div className="groupe">
          <Link href="/app/admin/messages" className="rang"><Rang icone="envoi" titre="Messages" detail={support ? `${support} à lire` : ""} /></Link>
          {FEATURES.retours && <Link href="/app/admin/retours" className="rang"><Rang icone="retour" titre="Retours à vide" detail={`${retours ?? 0} en ligne`} /></Link>}
          <Link href="/app/admin/avis" className="rang"><Rang icone="etoile" titre="Avis" detail={String(avis ?? 0)} /></Link>
        </div>
        <div className="groupe">
          <Link href="/app/admin/facturation" className="rang"><Rang icone="doc" titre="Facturation" detail={retard ? `${retard} en retard` : ""} /></Link>
          <Link href="/app/admin/prospection" className="rang"><Rang icone="bus" titre="Prospection" /></Link>
        </div>
        <div className="groupe">
          <SiteOuvert ouvert={!maintenance.actif} message={maintenance.message} retour={maintenance.retour} />
        </div>
        <Notifs essai />
        <Deconnexion />
      </main>
    </>
  );
}
