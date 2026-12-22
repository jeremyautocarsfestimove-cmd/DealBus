import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur, dateFuture } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { Trajet, Vide, jour } from "../../ui";

export const metadata = { title: "Missions", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Liste des missions du transporteur : à venir, puis passées.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProMissions({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const { data } = await supabase.from("missions")
    .select("id, statut, source, prix_final, demande:demandes(depart_adresse, arrivee_adresse, date_aller, passagers), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo, places)")
    .eq("transporteur_id", ctx.user.id).order("created_at", { ascending: false });
  const M = (data ?? []) as any[];
  const date = (m: any) => m.demande?.date_aller ?? m.retour?.date_dispo;
  const active = (m: any) => m.statut === "a_venir" && dateFuture(date(m));
  const actives = M.filter(active).sort((a, b) => String(date(a)).localeCompare(String(date(b))));
  const passees = M.filter((m) => !active(m));
  const voirPassees = vue === "passees";
  const ETAT: Record<string, { label: string; cls: string }> = {
    a_venir: { label: "À venir", cls: "vert" }, terminee_declaree: { label: "Terminée", cls: "bleu" }, annulee: { label: "Annulée", cls: "bleu" }, litige: { label: "Litige", cls: "or" },
  };

  return (
    <main className="corps">
      <div className="onglets">
        <Link href="/app/pro/missions" className={voirPassees ? "" : "on"}>À venir · {actives.length}</Link>
        <Link href="/app/pro/missions?vue=passees" className={voirPassees ? "on" : ""}>Passées · {passees.length}</Link>
      </div>
      {(voirPassees ? passees : actives).map((m) => {
        const e = ETAT[m.statut] ?? { label: m.statut, cls: "bleu" };
        return (
          <Link key={m.id} href={`/app/pro/missions/${m.id}`} className={`bloc ${!voirPassees ? "fort" : ""}`}>
            <div className="ligne"><span className={`pu ${e.cls}`}>{m.source === "retour_vide" ? "Retour à vide" : e.label}</span><span className="px">{euros(Number(m.prix_final))}</span></div>
            <Trajet de={m.demande?.depart_adresse ?? m.retour?.depart_adresse ?? ""} vers={m.demande?.arrivee_adresse ?? m.retour?.arrivee_adresse ?? ""} />
            <span className="s">{date(m) ? jour(String(date(m))) : ""} · {m.demande?.passagers ?? m.retour?.places} passagers</span>
          </Link>
        );
      })}
      {!voirPassees && !actives.length && <Vide titre="Aucune mission à venir" texte="Dès qu'un client retient votre offre, la mission apparaît ici avec ses coordonnées." />}
      {voirPassees && !passees.length && <p className="s c">Aucune mission passée.</p>}
    </main>
  );
}
