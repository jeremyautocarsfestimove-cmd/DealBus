import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur, dateFuture } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { FEATURES } from "@/lib/features";
import { jour, pluriel, Trajet, Vide } from "../../ui";

export const metadata = { title: "Mes offres", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUT: Record<string, { label: string; cls: string }> = {
  envoyee: { label: "En attente du client", cls: "info" },
  consultee: { label: "Consultée par le client", cls: "info" },
  retenue: { label: "Retenue par le client", cls: "ok" },
  non_retenue: { label: "Non retenue", cls: "" },
};

// Écran « Mes offres » du transporteur dans l'appli.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProOffres() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const { data: offres } = await supabase.from("offres")
    .select("id, demande_id, statut, prix_ttc, vehicule_places, demande:demandes(depart_adresse, arrivee_adresse, date_aller, passagers, statut)")
    .eq("transporteur_id", ctx.user.id).order("created_at", { ascending: false });
  const O = (offres ?? []) as any[];
  const enCours = (o: any) => o.statut === "retenue" ? dateFuture(o.demande?.date_aller) : ["envoyee", "consultee"].includes(o.statut) && ["ouverte", "selection"].includes(o.demande?.statut ?? "ouverte") && dateFuture(o.demande?.date_aller);
  const actives = O.filter(enCours);
  const archives = O.filter((o) => !enCours(o));

  const Carte = ({ o }: { o: any }) => {
    const s = STATUT[o.statut] ?? { label: o.statut, cls: "" };
    return (
      <Link href={`/pro/leads/${o.demande_id}`} className="appli-carte">
        <div className="appli-ligne"><span className={`appli-tag ${s.cls}`}>{s.label}</span><span className="appli-prix grand">{euros(Number(o.prix_ttc))}</span></div>
        <Trajet de={o.demande?.depart_adresse ?? ""} vers={o.demande?.arrivee_adresse ?? ""} />
        <p className="appli-sous">{jour(o.demande?.date_aller)} · {pluriel(o.demande?.passagers ?? 0, "passager")}{o.statut === "retenue" ? " · mission confirmée" : ""}</p>
      </Link>
    );
  };

  return (
    <main className="appli-corps">
      <h1 className="appli-titre">Mes offres</h1>
      {FEATURES.fraisService && <p className="appli-sous">Vos prix. Les frais de service sont ajoutés pour le client, sauf écoles et collectivités.</p>}
      {actives.map((o) => <Carte key={o.id} o={o} />)}
      {!actives.length && <Vide titre="Aucune offre en cours" texte="Répondez à une demande : votre offre apparaît ici avec la réponse du client." href="/app/pro" bouton="Voir les demandes" />}
      {archives.length > 0 && (
        <details>
          <summary>Offres passées ({archives.length})</summary>
          <ul>{archives.map((o) => <li key={o.id}>{jour(o.demande?.date_aller)} · {o.demande?.depart_adresse} → {o.demande?.arrivee_adresse} · {euros(Number(o.prix_ttc))} · {(STATUT[o.statut]?.label ?? o.statut).toLowerCase()}</li>)}</ul>
        </details>
      )}
    </main>
  );
}
