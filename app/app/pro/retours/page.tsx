import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import { PublierRetour, ReservationActions } from "@/app/pro/pro-actions";
import { jour, pluriel, Trajet } from "../../ui";

export const metadata = { title: "Retours à vide", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUTS: Record<string, string> = { publie: "En ligne", demande_recue: "Réservation à valider", confirme: "Réservé", expire: "Expiré", annule: "Annulé" };

// Écran « Vos retours à vide » du transporteur dans l'appli : réservations à valider, trajets en ligne, publication.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProRetours() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.retours) redirect("/app/pro");
  const { user } = ctx;
  const supabase = await createClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ data: retours }, { data: zones }] = await Promise.all([
    supabase.from("retours_vide").select("*, reservations:reservations_retour(*, client:profiles(nom, telephone, email))")
      .eq("transporteur_id", user.id).gte("date_dispo", aujourdhui).order("date_dispo", { ascending: true }),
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

  return (
    <main className="appli-corps">
      <h1 className="appli-titre">Vos retours à vide</h1>
      {liste.map((r) => {
        const attente = (r.reservations ?? []).filter((x: any) => x.statut === "en_attente");
        const validees = (r.reservations ?? []).filter((x: any) => x.statut === "validee");
        return (
          <section key={r.id} className={`appli-carte ${attente.length ? "neuve" : ""}`}>
            <div className="appli-ligne">
              <span className={attente.length ? "appli-puce" : `appli-tag ${validees.length ? "ok" : "info"}`}>{attente.length ? `${pluriel(attente.length, "réservation")} à valider` : STATUTS[r.statut] ?? r.statut}</span>
              <span className="appli-prix grand">{euros(Number(r.prix_fixe))} <small>net</small></span>
            </div>
            <Trajet de={r.depart_adresse} vers={r.arrivee_adresse} />
            <p className="appli-sous">{jour(r.date_dispo)}{r.heure_apres ? ` · départ après ${String(r.heure_apres).slice(0, 5).replace(":", " h ")}` : ""} · {r.places} places</p>
            {FEATURES.fraisService && <p className="appli-sous">Affiché {euros(calculFrais(Number(r.prix_fixe)).total)} au client, frais de service inclus.</p>}
            {attente.map((x: any) => <ReservationActions key={x.id} reservationId={x.id} retourId={r.id} />)}
            {validees.map((x: any) => (
              <div key={x.id} className="appli-rang appli-total"><span>{x.client?.nom ?? "Le client"}</span><small>{[x.client?.telephone, x.client?.email].filter(Boolean).join(" · ")}</small></div>
            ))}
          </section>
        );
      })}

      <p className="appli-trajet">Publier un trajet</p>
      {nbAlertes > 0 && <div className="appli-infos"><span className="appli-tag info" style={{ whiteSpace: "normal" }}>{pluriel(nbAlertes, "groupe")} {nbAlertes > 1 ? "attendent" : "attend"} un autocar au départ de vos zones</span></div>}
      <PublierRetour transporteurId={user.id} />
      <p className="appli-sous" style={{ textAlign: "center" }}>Votre nom s&apos;affiche au client après votre accord.</p>
    </main>
  );
}
