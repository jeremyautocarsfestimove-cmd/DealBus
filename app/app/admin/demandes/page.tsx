import Link from "next/link";
import { ORGANISMES } from "@/lib/assistant-demande";
import { Trajet, Vide, jour, pluriel } from "../../ui";
import { exigerAdmin } from "../garde";
import { Action } from "../actions";
import { Bascule } from "../commun";

export const metadata = { title: "Demandes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminDemandes({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "ouvertes" } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/demandes");
  const [{ data }, { data: M }] = await Promise.all([
    db.from("demandes").select("id, numero, statut, depart_adresse, arrivee_adresse, date_aller, passagers, organisme, created_at, relance_transporteurs_le").order("created_at", { ascending: false }).limit(300),
    db.from("missions").select("demande_id, statut"),
  ]);
  const D = (data ?? []) as any[];
  const { data: O } = D.length ? await db.from("offres").select("demande_id").in("demande_id", D.map((d) => d.id)) : { data: [] as any[] };
  const nb = new Map<string, number>();
  for (const o of (O ?? []) as any[]) nb.set(o.demande_id, (nb.get(o.demande_id) ?? 0) + 1);
  const reservee = new Set(((M ?? []) as any[]).filter((m) => m.statut !== "annulee").map((m) => m.demande_id));
  const ouvertes = D.filter((d) => d.statut === "ouverte" && !reservee.has(d.id));
  const reservees = D.filter((d) => reservee.has(d.id));
  const closes = D.filter((d) => d.statut !== "ouverte" && !reservee.has(d.id));
  const liste = vue === "reservees" ? reservees : vue === "closes" ? closes : ouvertes;
  const il48h = Date.now() - 48 * 3600000;
  // Une demande relancée auprès des transporteurs sort de l'alerte pendant 48 h
  const relancee = (d: any) => !!d.relance_transporteurs_le && new Date(d.relance_transporteurs_le).getTime() > il48h;
  const ilYA = (iso: string) => { const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return min < 1 ? "à l'instant" : min < 60 ? `il y a ${min} min` : min < 1440 ? `il y a ${Math.round(min / 60)} h` : "hier"; };
  const sous = (d: any) => [jour(String(d.date_aller)), `${d.passagers} passagers`, ORGANISMES.find((o) => o.id === d.organisme)?.label.replace(/^Une? /, "").toLowerCase()].filter(Boolean).join(" · ");

  return (
    <>
      <div className="titre-page"><h1>Demandes</h1></div>
      <main className="corps">
        <Bascule choix={[["/app/admin/demandes", "Demandes"], ["/app/admin/missions", "Missions"]]} actif="/app/admin/demandes" />
        <div className="onglets">
          <Link href="/app/admin/demandes" className={vue === "ouvertes" ? "on" : ""}>Ouvertes · {ouvertes.length}</Link>
          <Link href="/app/admin/demandes?vue=reservees" className={vue === "reservees" ? "on" : ""}>Réservées · {reservees.length}</Link>
          <Link href="/app/admin/demandes?vue=closes" className={vue === "closes" ? "on" : ""}>Closes</Link>
        </div>
        {liste.map((d) => {
          const n = nb.get(d.id) ?? 0;
          const sansOffre = vue === "ouvertes" && !n && new Date(d.created_at).getTime() < il48h;
          const urgente = sansOffre && !relancee(d);
          return (
            <section key={d.id} className={`bloc ${urgente ? "fort" : ""}`}>
              <Link href={`/app/admin/demandes/${d.id}`} className="lien-bloc">
                <div className="ligne"><span className={`pu ${urgente ? "or" : vue === "reservees" ? "vert" : "bleu"}`}>{urgente ? "Sans offre depuis 48 h" : vue === "reservees" ? "Réservée" : vue === "closes" ? (d.statut === "annulee" ? "Annulée" : "Close") : n ? pluriel(n, "offre") : sansOffre ? `Transporteurs relancés ${ilYA(d.relance_transporteurs_le)}` : "En attente d'offres"}</span><span className="s">n° {d.numero}</span></div>
                <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
                <span className="s">{sous(d)}</span>
              </Link>
              {urgente && <Action url="/api/admin/relance-transporteurs" corps={{ demande_id: d.id }} libelle="Relancer les transporteurs" />}
            </section>
          );
        })}
        {!liste.length && <Vide titre="Aucune demande" texte="Rien dans cette liste." />}
      </main>
    </>
  );
}
