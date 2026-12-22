import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Demande } from "@/lib/types";
import { contexteTransporteur } from "@/lib/pro";
import { ORGANISMES, EQUIPEMENTS, analyser, fmtDuree } from "@/lib/assistant-demande";
import { calcItineraire } from "@/lib/itineraire";
import { ItineraireMap } from "@/components/ItineraireMap";
import { Trajet, heure, jour } from "../../../../ui";

export const metadata = { title: "La demande", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Détail d'une demande pour le transporteur : la carte, le trajet, le groupe, ce qu'il faut prévoir.
export default async function AppProDemande({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await contexteTransporteur();
  if (!ctx) redirect(`/app/connexion?vue=connexion&next=/app/pro/offre/${id}/detail`);
  if (!ctx.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const { data: demande } = await supabase.from("demandes").select("*").eq("id", id).maybeSingle();
  if (!demande) notFound();
  const d = demande as Demande;

  const itin = await calcItineraire(d.depart_adresse, d.arrivee_adresse).catch(() => null);
  const km = itin?.km ?? (d.distance_km ? Number(d.distance_km) : null);
  const a = analyser({
    type_trajet: d.type_trajet, km, routeMin: itin?.minutes ?? null,
    date_aller: String(d.date_aller), heure_aller: d.heure_aller ? String(d.heure_aller).slice(0, 5) : "",
    date_retour: d.date_retour ? String(d.date_retour) : "", heure_retour: d.heure_retour ? String(d.heure_retour).slice(0, 5) : "",
    passagers: d.passagers, vehicule_utilise_sur_place: !!d.vehicule_utilise_sur_place,
  });
  const simple = d.type_trajet === "aller_simple";
  const besoins = ((d.equipements ?? []) as string[]).map((e) => EQUIPEMENTS.find((x) => x.id === e)?.label).filter(Boolean).join(", ");
  const organisme = ORGANISMES.find((o) => o.id === d.organisme)?.label.replace(/^Une? /, "");
  const L = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="ligne"><span>{t}</span><b>{children}</b></div>;

  return (
    <>
      <div className="resume"><Trajet de={d.depart_adresse} vers={d.arrivee_adresse} /><span className="s">Demande n° {d.numero} · {jour(String(d.date_aller))} · {d.passagers} passagers</span></div>
      <main className="corps serre">
        <div className="bloc carte-b"><ItineraireMap depart={d.depart_adresse} arrivee={d.arrivee_adresse} allerRetour={d.type_trajet === "aller_retour"} montrerTemps /></div>

        <section className="bloc"><div className="recap fiche">
          <L t="Départ">{d.depart_adresse}</L>
          <L t="Destination">{d.arrivee_adresse}</L>
          <L t="Aller">{jour(String(d.date_aller))}{d.heure_aller ? `, ${heure(String(d.heure_aller))}` : ""}</L>
          {!simple && d.date_retour && <L t={d.type_trajet === "circuit" ? "Fin du circuit" : "Retour"}>{jour(String(d.date_retour))}{d.heure_retour ? `, ${heure(String(d.heure_retour))}` : ""}</L>}
          <L t="Type">{simple ? "Aller simple" : d.type_trajet === "circuit" ? "Circuit" : "Aller-retour"}{!simple && d.sur_place_repondu ? (d.vehicule_utilise_sur_place ? ", l'autocar reste sur place" : ", dépose puis reprise") : ""}</L>
          {a.km ? <L t="Distance par trajet">{a.km.toLocaleString("fr-FR")} km{a.routeMin ? `, ${fmtDuree(a.routeMin)} de route` : ""}</L> : null}
          {a.nuits > 0 && <L t="Nuits sur place">{a.nuits}</L>}
        </div></section>

        <section className="bloc"><div className="recap fiche">
          <L t="Groupe">{d.passagers} passagers{organisme ? `, ${organisme.toLowerCase()}` : ""}</L>
          {d.motif && <L t="Occasion">{d.motif}</L>}
          {a.gabarit && <L t="Véhicule conseillé">{a.gabarit.label}</L>}
          {besoins && <L t="À bord">{besoins}</L>}
        </div>
        {d.precisions && <span className="s" style={{ whiteSpace: "pre-line" }}>« {d.precisions} »</span>}
        </section>

        {a.alertes.filter((x) => x.niveau === "attention").map((x) => <p key={x.titre} className="s"><b>{x.titre}.</b> {x.texte}</p>)}
      </main>
      <div className="pied"><Link href={`/app/pro/offre/${id}/messages`} className="btn clair">Écrire au client</Link></div>
    </>
  );
}
