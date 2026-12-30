import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import type { RetourVide } from "@/lib/types";
import { ReserverRetourButton } from "./reserver-button";
import { retoursConfirmes } from "@/lib/retours-confirmes";
import { SupprimerMotifSite } from "@/components/SupprimerMotif";
import { MOTIFS_RESERVATION } from "@/lib/motifs";
import { AlerteRetour, type Alerte } from "./alerte";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import Link from "next/link";

// Module en pause : la page reste accessible mais sort de l'index de Google.
export const metadata = { title: "Retours à vide", robots: { index: FEATURES.retours, follow: true }, alternates: { canonical: "/retours" } };

export default async function RetoursPage() {
  if (!FEATURES.retours) {
    return (
      <>
        <Nav />
        <main className="max-w-2xl mx-auto px-7 py-24 text-center">
          <p className="eyebrow mb-4">Module en pause</p>
          <h1 className="h-display text-4xl mb-4">Les retours à vide reviendront bientôt.</h1>
          <p className="text-blanc-dim mb-8">
            Nous concentrons DealBus sur la demande de devis. En attendant, décrivez votre trajet :
            les transporteurs de votre région vous répondent avec des offres fermes.
          </p>
          <Link href="/demande" className="btn-primary">Demander des devis →</Link>
        </main>
      </>
    );
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: retours } = await supabase
    .from("retours_vide")
    .select("*, transporteur:transporteurs_anonymes(numero_anonyme)")
    .in("statut", ["publie", "demande_recue"])
    .order("date_dispo", { ascending: true });

  // Réservations du client connecté sur ces trajets (RLS : il ne voit que les siennes)
  const { data: mesResas } = user
    ? await supabase.from("reservations_retour").select("id, retour_id, statut").eq("client_id", user.id)
    : { data: [] };
  const confirmes = user ? await retoursConfirmes(user.id) : [];
  const resaMap = new Map((mesResas ?? []).map((r) => [r.retour_id, r]));

  const list = (retours ?? []) as (RetourVide & { transporteur: { numero_anonyme: number } })[];

  // Alertes en cours du client connecté. Si la table n'existe pas encore, la page s'affiche sans.
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const { data: mesAlertes } = user
    ? await supabase.from("alertes_retour").select("id, depart_ville, arrivee_ville, date_debut, date_fin, passagers")
        .eq("client_id", user.id).eq("active", true).gte("date_fin", aujourdhui).order("date_debut", { ascending: true })
    : { data: [] };

  return (
    <>
      <Nav />
      <main className="max-w-4xl mx-auto px-7 py-14">
        <p className="eyebrow mb-4">Retours à vide</p>
        <h1 className="h-display text-4xl mb-3">Un autocar qui rentre à vide, à prix réduit.</h1>
        <p className="text-blanc-dim mb-8 max-w-xl">
          Après avoir déposé un groupe, un transporteur publie son trajet retour : l&apos;autocar entier, à prix fixe,
          pour votre groupe. Le premier qui réserve est servi, et le transporteur valide avant confirmation.
        </p>

        {confirmes.length > 0 && (
          <div className="space-y-3.5 mb-8">
            {confirmes.map((c) => (
              <div key={c.id} className="card border-vert/40">
                <div className="flex items-center justify-between flex-wrap gap-3 mb-2">
                  <span className="flex items-center gap-3 font-condensed font-semibold text-xl uppercase">
                    <span className="tag bg-vert-dim text-vert">Trajet confirmé</span>
                    {c.depart} <span className="text-blanc-faint font-sans normal-case font-normal">→</span> {c.arrivee}
                  </span>
                  <span className="font-mono text-xl font-semibold text-ambre-fort">{c.prix_fixe.toLocaleString("fr-FR")} €</span>
                </div>
                <p className="font-mono text-xs text-blanc-faint mb-4">
                  {new Date(c.date_dispo).toLocaleDateString("fr-FR")}{c.heure_apres ? `, départ après ${c.heure_apres.slice(0, 5)}` : ""} · autocar jusqu&apos;à {c.places} passagers
                </p>
                <div className="border-t border-ligne pt-4 text-[14px]">
                  <p><strong>Votre transporteur :</strong> {[c.transporteur.raison_sociale, c.transporteur.nom].filter(Boolean).join(", ")}</p>
                  <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                    {c.transporteur.telephone && <a className="underline underline-offset-4" href={`tel:${c.transporteur.telephone.replace(/\s/g, "")}`}>{c.transporteur.telephone}</a>}
                    {c.transporteur.email && <a className="underline underline-offset-4" href={`mailto:${c.transporteur.email}`}>{c.transporteur.email}</a>}
                  </p>
                  <p className="mt-2 text-[12.5px] text-blanc-faint">Le prix se règle directement au transporteur.</p>
                  {c.annulation_en_cours ? <p className="mt-2 text-[13px]">Annulation demandée : DealBus examine le motif.</p>
                    : c.mission_id ? <div className="mt-2"><SupprimerMotifSite url={`/api/missions/${c.mission_id}/cancel`} corps={{}} motifs={MOTIFS_RESERVATION} bouton="Annuler ce trajet" valider="Demander l'annulation"
                      aide="Ce trajet est confirmé : DealBus examine votre motif et prévient le transporteur. D'ici là, il reste prévu." /></div> : null}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3.5">
          {list.map((r) => (
            <div key={r.id} className="card">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-2">
                <span className="flex items-center gap-3 font-condensed font-semibold text-xl uppercase">
                  <span className="tag bg-ambre-dim text-ambre-fort">Retour à vide</span>
                  {r.depart_adresse} <span className="text-blanc-faint font-sans normal-case font-normal">→</span> {r.arrivee_adresse}
                </span>
                <span className="font-mono text-xl font-semibold text-ambre-fort">
                  {FEATURES.fraisService ? euros(calculFrais(Number(r.prix_fixe)).total) : `${Number(r.prix_fixe).toLocaleString("fr-FR")} €`}
                  <span className="text-[11px] text-blanc-faint uppercase ml-1.5">{FEATURES.fraisService ? "frais de service inclus" : "prix fixe"}</span>
                </span>
              </div>
              <p className="font-mono text-xs text-blanc-faint mb-4">
                {new Date(r.date_dispo).toLocaleDateString("fr-FR")}
                {r.heure_apres ? `, départ après ${r.heure_apres.slice(0, 5)}` : ""} ·
                autocar jusqu&apos;à {r.places} passagers · Transporteur #{r.transporteur?.numero_anonyme}
                {Number(r.perimetre_km) > 0 ? ` · prise en charge ou dépose possible jusqu'à ${r.perimetre_km} km du trajet` : ""}
              </p>
              <div className="border-t border-ligne pt-4">
                {r.statut === "demande_recue" && (!resaMap.get(r.id) || ["refusee", "annulee"].includes(resaMap.get(r.id)!.statut)) ? <span className="font-mono text-[12.5px] text-blanc-dim">Déjà demandé par un autre groupe</span> :
                <ReserverRetourButton
                  retourId={r.id}
                  perimetre={Number(r.perimetre_km ?? 0)}
                  de={r.depart_adresse}
                  vers={r.arrivee_adresse}
                  initialStatut={resaMap.get(r.id)?.statut === "annulee" ? "idle" : (resaMap.get(r.id)?.statut as "en_attente" | "validee" | "refusee" | undefined) ?? "idle"}
                />}
              </div>
            </div>
          ))}
          {!list.length && <p className="text-blanc-dim">Aucun retour à vide publié pour le moment. Créez une alerte ci-dessous pour être prévenu du prochain.</p>}
        </div>

        <p className="mt-6 mb-10 text-[13px] text-blanc-dim bg-vert-dim border border-vert/30 rounded-sm px-4 py-3">
          Un trajet demandé n&apos;est proposé à personne d&apos;autre le temps que le transporteur valide votre réservation.
        </p>

        <AlerteRetour connecte={!!user} alertes={(mesAlertes ?? []) as Alerte[]} />
      </main>
    </>
  );
}
