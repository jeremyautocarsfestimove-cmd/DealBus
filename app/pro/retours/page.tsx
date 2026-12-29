import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { PublierRetour, ReservationActions } from "../pro-actions";
import { SupprimerMotifSite } from "@/components/SupprimerMotif";
import { MOTIFS_RETOUR } from "@/lib/motifs";

export const metadata = { title: "Retours à vide — DealBus", robots: { index: false, follow: false } };

const STATUTS: Record<string, string> = {
  publie: "En ligne",
  demande_recue: "Réservation à valider",
  confirme: "Réservé",
  expire: "Expiré",
  annule: "Annulé",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function RetoursProPage() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.retours) redirect("/pro");
  const { user } = ctx;
  const supabase = await createClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [{ data: retours }, { data: zones }] = await Promise.all([
    supabase.from("retours_vide").select("*, reservations:reservations_retour(*, client:profiles(nom, telephone, email))")
      .eq("transporteur_id", user.id).neq("statut", "annule").order("date_dispo", { ascending: true }),
    supabase.from("transporteur_zones").select("departement").eq("transporteur_id", user.id),
  ]);

  // Nombre de groupes en alerte au départ des zones du transporteur.
  // Lecture côté serveur uniquement : aucune donnée personnelle n'est transmise, juste un total.
  let nbAlertes = 0;
  const depts = (zones ?? []).map((z: any) => z.departement);
  if (depts.length) {
    const { count } = await createAdminClient().from("alertes_retour").select("id", { count: "exact", head: true })
      .eq("active", true).gte("date_fin", aujourdhui).in("depart_departement", depts);
    nbAlertes = count ?? 0;
  }

  const eur = (n: number) => Number(n).toLocaleString("fr-FR") + " €";
  const liste = (retours ?? []) as any[];
  const aVenir = liste.filter((r) => r.date_dispo >= aujourdhui);
  const passes = liste.filter((r) => r.date_dispo < aujourdhui);
  // Missions nées d'un trajet réservé : leur annulation passe par DealBus
  const { data: missions } = aVenir.length
    ? await supabase.from("missions").select("id, retour_id, statut, annulation_demandee_at, annulation_decision").in("retour_id", aVenir.map((r) => r.id)).eq("transporteur_id", user.id)
    : { data: [] as any[] };
  const mission = new Map(((missions ?? []) as any[]).map((m) => [m.retour_id, m]));

  return (
    <div className="max-w-3xl">
      <h1 className="h-display text-3xl mb-2">Retours à vide</h1>
      <p className="text-[15px] text-[#5b5f68] mb-5">
        Un autocar rentre sans passagers ? Publiez le trajet à prix fixe. Un groupe le réserve en entier et vous validez avant confirmation.
      </p>

      {nbAlertes > 0 && (
        <p className="mb-5 rounded-2xl bg-[#E3EEFA] text-[#1F5FA8] text-[14px] font-medium px-4 py-3">
          {nbAlertes} groupe{nbAlertes > 1 ? "s ont" : " a"} une alerte au départ de vos zones. {nbAlertes > 1 ? "Ils sont prévenus" : "Il est prévenu"} par e-mail dès que vous publiez un trajet qui correspond.
        </p>
      )}

      <PublierRetour transporteurId={user.id} />

      <div className="space-y-3">
        {aVenir.map((r) => (
          <div key={r.id} className="card">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <p className="font-semibold">{r.depart_adresse} → {r.arrivee_adresse}</p>
              <span className="tag bg-[#FFF4E0] text-[#B26A00]">{eur(r.prix_fixe)}</span>
            </div>
            <p className="text-[12.5px] text-[#77756F] mt-1">
              {new Date(r.date_dispo).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
              {r.heure_apres ? `, départ après ${String(r.heure_apres).slice(0, 5)}` : ""} · {r.places} places · {STATUTS[r.statut] ?? r.statut}
              {Number(r.perimetre_km) > 0 ? ` · lieu en chemin accepté jusqu'à ${r.perimetre_km} km` : ""}
            </p>
            {(r.reservations ?? []).filter((x: any) => x.statut === "en_attente").map((resa: any) => (
              <div key={resa.id} className="mt-3 pt-3 border-t border-ligne flex items-center justify-between gap-3 flex-wrap">
                <span className="text-[13.5px] font-medium">Un groupe demande ce trajet</span>
                <ReservationActions reservationId={resa.id} retourId={r.id} />
              </div>
            ))}
            {(r.reservations ?? []).filter((x: any) => ["en_attente", "validee"].includes(x.statut) && (x.prise_en_charge || x.depose)).map((x: any) => (
              <p key={`l${x.id}`} className="mt-3 rounded-2xl bg-[#FFF4E0] text-[13.5px] px-4 py-3">
                {x.prise_en_charge && <>Prise en charge demandée : <strong>{x.prise_en_charge}</strong><br /></>}
                {x.depose && <>Dépose demandée : <strong>{x.depose}</strong><br /></>}
                <span className="text-[12.5px] text-[#77756F]">À {x.ecart_km ?? 0} km de votre trajet au plus. Le prix ne change pas.</span>
              </p>
            ))}
            {(r.reservations ?? []).filter((x: any) => x.statut === "validee").map((resa: any) => (
              <p key={resa.id} className="mt-3 pt-3 border-t border-ligne text-[13.5px]">
                Réservé par <strong>{resa.client?.nom ?? "le client"}</strong>
                {resa.client?.telephone ? ` · ${resa.client.telephone}` : ""}{resa.client?.email ? ` · ${resa.client.email}` : ""}
              </p>
            ))}
            {(() => {
              const m = mission.get(r.id);
              if (r.statut === "confirme") {
                if (!m || m.statut !== "a_venir") return null;
                if (m.annulation_demandee_at && !m.annulation_decision) return <p className="mt-3 text-[13px] text-[#77756F]">Annulation demandée : DealBus examine votre motif.</p>;
                return <div className="mt-3"><SupprimerMotifSite url={`/api/missions/${m.id}/cancel`} corps={{}} motifs={MOTIFS_RETOUR} bouton="Annuler ce trajet réservé" valider="Demander l'annulation"
                  aide="Ce trajet est réservé : DealBus examine votre motif et prévient le client. D'ici là, la mission reste prévue." /></div>;
              }
              const actives = (r.reservations ?? []).filter((x: any) => ["en_attente", "a_payer", "validee"].includes(x.statut));
              return (
                <div className="mt-3 flex flex-wrap items-start gap-x-5 gap-y-2">
                  {actives.length ? <span className="text-[13px] text-[#77756F]">Un client a demandé ce trajet : il ne peut plus être modifié.</span> : <PublierRetour transporteurId={user.id} retour={r} />}
                  <SupprimerMotifSite url="/api/retours/gerer" corps={{ action: "supprimer", retour_id: r.id }} motifs={MOTIFS_RETOUR} bouton="Supprimer"
                    aide={actives.length ? "Le trajet sort de la liste et le client en attente est prévenu avec votre motif." : "Le trajet sort de la liste. Pourquoi le supprimez-vous ?"} />
                </div>
              );
            })()}
          </div>
        ))}
        {!aVenir.length && <p className="text-[14px] text-[#77756F]">Aucun trajet en ligne. Publiez votre prochain retour à vide ci-dessus.</p>}
      </div>

      {passes.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-[14px] font-medium">Trajets passés ({passes.length})</summary>
          <ul className="mt-3 space-y-2">
            {passes.map((r) => (
              <li key={r.id} className="text-[13px] text-[#77756F]">
                {new Date(r.date_dispo).toLocaleDateString("fr-FR")} · {r.depart_adresse} → {r.arrivee_adresse} · {eur(r.prix_fixe)} · {STATUTS[r.statut] ?? r.statut}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
