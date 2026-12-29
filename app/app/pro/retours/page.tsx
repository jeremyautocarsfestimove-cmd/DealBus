import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import { ModifierRetourApp, PublierRetourApp, RepondreReservation } from "./actions";
import { SupprimerMotif } from "../../supprimer";
import { MOTIFS_RETOUR } from "@/lib/motifs";
import { Trajet, heure, jour, pluriel } from "../../ui";

export const metadata = { title: "Retours à vide", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUTS: Record<string, string> = { publie: "En ligne", demande_recue: "Réservation à valider", confirme: "Réservé", expire: "Expiré", annule: "Annulé" };

// Écran « Retours à vide » du transporteur (maquette validée) : réservations à valider, trajets en ligne, publication.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProRetours() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.retours) redirect("/app/pro");
  const { user } = ctx;
  const supabase = await createClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ data: retours }, { data: zones }] = await Promise.all([
    supabase.from("retours_vide").select("*, reservations:reservations_retour(*, client:profiles(nom, telephone, email))")
      .eq("transporteur_id", user.id).neq("statut", "annule").gte("date_dispo", aujourdhui).order("date_dispo", { ascending: true }),
    supabase.from("transporteur_zones").select("departement").eq("transporteur_id", user.id),
  ]);
  let nbAlertes = 0;
  const depts = (zones ?? []).map((z: any) => z.departement);
  if (depts.length) {
    const { count } = await createAdminClient().from("alertes_retour").select("id", { count: "exact", head: true })
      .eq("active", true).gte("date_fin", aujourdhui).in("depart_departement", depts);
    nbAlertes = count ?? 0;
  }
  const liste = (retours ?? []) as any[];
  // Missions nées d'un trajet réservé : leur annulation passe par DealBus
  const { data: missions } = liste.length
    ? await supabase.from("missions").select("id, retour_id, statut, annulation_demandee_at, annulation_decision").in("retour_id", liste.map((r) => r.id)).eq("transporteur_id", user.id)
    : { data: [] as any[] };
  const mission = new Map(((missions ?? []) as any[]).map((m) => [m.retour_id, m]));

  return (
    <>
      <div className="titre-page"><h1>Retours à vide</h1></div>
      <main className="corps">
        {liste.map((r) => {
          const attente = (r.reservations ?? []).filter((x: any) => x.statut === "en_attente");
          const validees = (r.reservations ?? []).filter((x: any) => x.statut === "validee");
          return (
            <section key={r.id} className={`bloc ${attente.length ? "fort" : ""}`}>
              <div className="ligne">
                <span className={`pu ${attente.length ? "or" : validees.length ? "vert" : "bleu"}`}>{attente.length ? `${pluriel(attente.length, "réservation")} à valider` : STATUTS[r.statut] ?? r.statut}</span>
                <span className="px">{euros(Number(r.prix_fixe))} <small>net</small></span>
              </div>
              <Trajet de={r.depart_adresse} vers={r.arrivee_adresse} />
              <span className="s">{jour(r.date_dispo)}{r.heure_apres ? ` · après ${heure(r.heure_apres)}` : ""} · {r.places} places</span>
              {FEATURES.fraisService && <span className="s">Affiché {euros(calculFrais(Number(r.prix_fixe)).total)} au client, frais de service inclus.</span>}
              {Number(r.perimetre_km) > 0 && <span className="s">Lieu en chemin accepté jusqu&apos;à {r.perimetre_km} km du trajet.</span>}
              {[...attente, ...validees].filter((x: any) => x.prise_en_charge || x.depose).map((x: any) => (
                <div key={`l${x.id}`} className="recap">
                  {x.prise_en_charge && <div className="ligne"><span>Prise en charge demandée<small>{x.prise_en_charge}</small></span></div>}
                  {x.depose && <div className="ligne"><span>Dépose demandée<small>{x.depose}</small></span></div>}
                  <div className="ligne"><span><small>À {x.ecart_km ?? 0} km de votre trajet au plus. Le prix ne change pas.</small></span></div>
                </div>
              ))}
              {attente.map((x: any) => <RepondreReservation key={x.id} reservationId={x.id} />)}
              {validees.map((x: any) => (
                <div key={x.id} className="recap"><div className="ligne"><span>{x.client?.nom ?? "Le client"}<small>{[x.client?.telephone, x.client?.email].filter(Boolean).join(" · ")}</small></span></div></div>
              ))}
              {(() => {
                const m = mission.get(r.id);
                if (r.statut === "confirme") {
                  if (!m || m.statut !== "a_venir") return null;
                  if (m.annulation_demandee_at && !m.annulation_decision) return <span className="s">Annulation demandée : DealBus examine votre motif.</span>;
                  return <SupprimerMotif url={`/api/missions/${m.id}/cancel`} corps={{}} motifs={MOTIFS_RETOUR} bouton="Annuler ce trajet réservé" valider="Demander l'annulation"
                    aide="Ce trajet est réservé : DealBus examine votre motif et prévient le client. D'ici là, la mission reste prévue." />;
                }
                const libre = !(r.reservations ?? []).some((x: any) => ["en_attente", "a_payer", "validee"].includes(x.statut));
                return (
                  <>
                    {libre ? <ModifierRetourApp retour={r} transporteurId={user.id} /> : <span className="s">Un client a demandé ce trajet : il ne peut plus être modifié.</span>}
                    <SupprimerMotif url="/api/retours/gerer" corps={{ action: "supprimer", retour_id: r.id }} motifs={MOTIFS_RETOUR} bouton="Supprimer ce trajet"
                      aide={attente.length ? "Le trajet sort de la liste et le client en attente est prévenu avec votre motif." : "Le trajet sort de la liste. Pourquoi le supprimez-vous ?"} />
                  </>
                );
              })()}
            </section>
          );
        })}

        <h2>Publier un trajet</h2>
        {nbAlertes > 0 && <p className="s">{pluriel(nbAlertes, "groupe")} {nbAlertes > 1 ? "attendent" : "attend"} un autocar au départ de vos zones.</p>}
        <PublierRetourApp transporteurId={user.id} />
        <p className="s c">Votre nom s&apos;affiche au client après votre accord.</p>
      </main>
    </>
  );
}
