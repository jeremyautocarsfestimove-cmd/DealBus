import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FormAnnulation } from "../../../annulation";
import { Vide } from "../../../ui";
import { Avis, Clore } from "./actions";

export const metadata = { title: "Gérer ma demande", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Selon l'état : modifier ou clore une demande sans offre, demander l'annulation, ou laisser un avis après le voyage.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppGerer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=/app/demandes/${id}/gerer`);
  const retour = `/app/demandes/${id}`;
  const { data: d } = await supabase.from("demandes").select("id, statut, annulation_demandee_at, annulation_decision").eq("id", id).eq("client_id", user.id).maybeSingle() as any;
  if (!d) redirect("/app/demandes");

  const { data: mission } = await supabase.from("missions").select("id, statut, transporteur_id, annulation_demandee_at, annulation_decision").eq("demande_id", id).maybeSingle() as any;
  if (mission) {
    const enCours = mission.annulation_demandee_at && !mission.annulation_decision;
    if (mission.statut === "terminee_declaree") {
      const { data: avis } = await supabase.from("avis").select("note").eq("mission_id", mission.id).maybeSingle();
      if (avis) return <main className="corps"><Vide titre="Merci pour votre avis" texte={`Vous avez donné ${avis.note} sur 5 à ce transporteur.`} href={retour} bouton="Revenir à ma demande" /></main>;
      return <Avis missionId={mission.id} clientId={user.id} transporteurId={mission.transporteur_id} retour={retour} />;
    }
    if (mission.statut !== "a_venir") return <main className="corps"><Vide titre="Rien à gérer" texte="Cette réservation est close." href={retour} bouton="Revenir à ma demande" /></main>;
    if (enCours) return <main className="corps"><Vide titre="Annulation demandée" texte="DealBus examine votre motif. La réservation reste prévue tant que l'annulation n'est pas validée." href={retour} bouton="Revenir à ma demande" /></main>;
    return <FormAnnulation cible="mission" id={mission.id} role="client" retour={retour} />;
  }

  if (d.statut !== "ouverte") return <main className="corps"><Vide titre="Demande close" texte="Cette demande ne peut plus être modifiée." href="/app/demandes" bouton="Voir mes demandes" /></main>;
  if (d.annulation_demandee_at && !d.annulation_decision) return <main className="corps"><Vide titre="Annulation demandée" texte="DealBus examine votre motif. La demande reste ouverte d'ici là." href={retour} bouton="Revenir à ma demande" /></main>;

  const { count } = await supabase.from("offres").select("id", { count: "exact", head: true }).eq("demande_id", id);
  if ((count ?? 0) > 0) return <FormAnnulation cible="demande" id={id} role="client" retour={retour} />;

  return (
    <main className="corps">
      <h1 className="q">Que voulez-vous faire ?</h1>
      <p className="s">Aucune offre n&apos;est encore arrivée : vous pouvez modifier votre demande ou la clore librement.</p>
      <Link href={`/app/devis?modifier=${id}`} className="btn">Modifier ma demande</Link>
      <Clore demandeId={id} />
    </main>
  );
}
