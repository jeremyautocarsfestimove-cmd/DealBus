import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur } from "@/lib/pro";
import { Trajet, Vide, jour } from "../../ui";

export const metadata = { title: "Avis clients", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Avis laissés par les clients après une mission.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProAvis() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const { data } = await supabase.from("avis")
    .select("*, client:profiles(nom), mission:missions(demande:demandes(depart_adresse, arrivee_adresse, date_aller))")
    .eq("transporteur_id", ctx.user.id).order("created_at", { ascending: false });
  const A = (data ?? []) as any[];
  const moyenne = A.length ? A.reduce((s, a) => s + Number(a.note), 0) / A.length : 0;
  const Etoiles = ({ n }: { n: number }) => <span className="etoiles-l" aria-label={`${n} sur 5`}>{"★".repeat(Math.round(n))}<i>{"★".repeat(5 - Math.round(n))}</i></span>;

  return (
    <main className="corps">
      <section className="bloc fort">
        <span className="s">Note moyenne</span>
        <span className="px grandp">{A.length ? moyenne.toFixed(1).replace(".", ",") : "–"} <small>sur 5</small></span>
        <Etoiles n={moyenne} />
        <span className="s">{A.length} avis · {ctx.transporteur.nb_missions ?? 0} missions réalisées</span>
      </section>
      {A.map((a) => {
        const d = a.mission?.demande;
        return (
          <section key={a.id} className="bloc">
            <div className="ligne"><Etoiles n={Number(a.note)} /><span className="s">{d?.date_aller ? jour(String(d.date_aller)) : ""}</span></div>
            {d && <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />}
            {a.commentaire && <span className="s" style={{ whiteSpace: "pre-line" }}>« {a.commentaire} »</span>}
            {a.client?.nom && <span className="s">{a.client.nom}</span>}
          </section>
        );
      })}
      {!A.length && <Vide titre="Pas encore d'avis" texte="Les clients notent la mission une fois réalisée. Votre note moyenne apparaît sur vos offres." />}
    </main>
  );
}
