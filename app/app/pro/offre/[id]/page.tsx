import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Demande } from "@/lib/types";
import { contexteTransporteur, ville } from "@/lib/pro";
import { fraisPayesParClient } from "@/lib/frais";
import { ORGANISMES, EQUIPEMENTS, analyser } from "@/lib/assistant-demande";
import { estimerFourchette } from "@/lib/calibration-serveur";
import { calcItineraire } from "@/lib/itineraire";
import { TYPES_VEHICULES } from "@/app/pro/pro-actions";
import { Ic, Trajet, Vide, heure, jour } from "../../../ui";
import { FormOffre } from "./form";

export const metadata = { title: "Votre offre", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Votre offre » du transporteur (maquette validée) : le résumé de la demande, le prix, le véhicule, ce qui est inclus.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProOffre({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await contexteTransporteur();
  if (!ctx) redirect(`/app/connexion?vue=connexion&next=/app/pro/offre/${id}`);
  if (!ctx.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const moi = ctx.user.id;

  const { data: demande } = await supabase.from("demandes").select("*").eq("id", id).maybeSingle();
  if (!demande) notFound();
  const d = demande as Demande;

  const [{ data: mission }, { data: offre }, { data: flotte }] = await Promise.all([
    supabase.from("missions").select("id").eq("demande_id", id).eq("transporteur_id", moi).maybeSingle(),
    supabase.from("offres").select("prix_ttc, statut").eq("demande_id", id).eq("transporteur_id", moi).maybeSingle(),
    supabase.from("vehicules").select("id, type, marque_modele, places, annee").eq("transporteur_id", moi).order("created_at", { ascending: true }),
  ]);
  if (mission) redirect(`/app/pro/missions/${mission.id}`);

  const hA = d.heure_aller ? heure(String(d.heure_aller)) : "", hR = d.heure_retour ? heure(String(d.heure_retour)) : "";
  const organisme = ORGANISMES.find((o) => o.id === d.organisme)?.label.replace(/^Une? /, "").toLowerCase();
  const Resume = () => (
    <div className="resume">
      <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
      <span className="s">{[jour(String(d.date_aller)), hA && hR ? `${hA} à ${hR}` : hA, `${d.passagers} passagers`, organisme].filter(Boolean).join(" · ")}</span>
    </div>
  );
  const detail = `/app/pro/offre/${id}/detail`;

  if (offre || d.statut !== "ouverte") {
    const etat = offre?.statut === "non_retenue" ? { t: "Offre non retenue", x: "Le client a retenu une autre offre." }
      : d.statut === "annulee" ? { t: "Demande annulée", x: "Le client a annulé sa demande." }
      : d.statut === "expiree" ? { t: "Demande expirée", x: "La date de départ est dépassée." }
      : offre ? { t: "Votre offre est envoyée", x: `Vous avez proposé ${Number(offre.prix_ttc).toLocaleString("fr-FR")} €. Vous êtes prévenu dès que le client répond.` }
      : { t: "Demande close", x: "Cette demande ne reçoit plus d'offres." };
    return (
      <>
        <Resume />
        <main className="corps">
          <Vide titre={etat.t} texte={etat.x} />
          <Link href={detail} className="btn clair">Voir la demande</Link>
          <Link href={`/app/pro/offre/${id}/messages`} className="btn clair">Écrire au client</Link>
        </main>
      </>
    );
  }

  // Estimation vue par le client, pour situer le prix
  const itin = await calcItineraire(d.depart_adresse, d.arrivee_adresse).catch(() => null);
  const km = itin?.km ?? (d.distance_km ? Number(d.distance_km) : null);
  const analyse = analyser({
    type_trajet: d.type_trajet, km, routeMin: itin?.minutes ?? null,
    date_aller: String(d.date_aller), heure_aller: d.heure_aller ? String(d.heure_aller).slice(0, 5) : "",
    date_retour: d.date_retour ? String(d.date_retour) : "", heure_retour: d.heure_retour ? String(d.heure_retour).slice(0, 5) : "",
    passagers: d.passagers, vehicule_utilise_sur_place: !!d.vehicule_utilise_sur_place,
  });
  const fourchette = await estimerFourchette(analyse, d.type_trajet).catch(() => null);
  const besoins = ((d.equipements ?? []) as string[]).map((e) => EQUIPEMENTS.find((x) => x.id === e)?.label).filter(Boolean).join(", ");

  return (
    <>
      <Resume />
      <FormOffre
        demandeId={id}
        fraisClient={fraisPayesParClient(d.organisme)}
        fourchette={fourchette ? { min: fourchette.min, max: fourchette.max } : null}
        nuits={analyse.nuits > 0}
        flotte={((flotte ?? []) as any[]).map((v) => ({ id: v.id, nom: `${TYPES_VEHICULES[v.type] ?? v.type}${v.marque_modele ? `, ${v.marque_modele}` : ""}`, places: v.places, annee: v.annee }))}
        recap={{ de: ville(d.depart_adresse), vers: ville(d.arrivee_adresse), date: jour(String(d.date_aller)) }}
      >
        <section className="bloc contexte">
          {besoins && <span className="s"><b>À bord :</b> {besoins.toLowerCase()}</span>}
          {d.precisions && <span className="s extrait">« {d.precisions} »</span>}
          <div className="duo">
            <Link href={detail} className="voir2">Itinéraire et détail <Ic n="droite" /></Link>
            <Link href={`/app/pro/offre/${id}/messages`} className="voir2">Écrire au client <Ic n="droite" /></Link>
          </div>
        </section>
      </FormOffre>
    </>
  );
}
