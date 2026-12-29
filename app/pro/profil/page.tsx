import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur, initiales } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { ParametresDevis } from "../parametres-devis";
import { GererVehicules, CgvForm, GererZones, DemanderSuppression, ModifierProfilTransporteur, ReglageContreOffre } from "../pro-actions";

export const metadata = { title: "Mon entreprise — DealBus", robots: { index: false, follow: false } };

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function ProfilProPage() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/pro");
  const { user, transporteur } = ctx;
  const supabase = await createClient();
  const [{ data: profil }, { data: vehicules }, { data: zones }] = await Promise.all([
    supabase.from("profiles").select("nom, telephone, email").eq("id", user.id).maybeSingle(),
    supabase.from("vehicules").select("*").eq("transporteur_id", user.id).order("created_at", { ascending: true }),
    supabase.from("transporteur_zones").select("departement").eq("transporteur_id", user.id).order("departement", { ascending: true }),
  ]);
  const { data: reglage } = await supabase.from("transporteur_reglages").select("contre_offre_auto").eq("transporteur_id", user.id).maybeSingle();

  const SECTIONS = [
    { id: "coordonnees", label: "Coordonnées" },
    { id: "zones", label: "Mes zones" },
    { id: "depot", label: "Mon dépôt" },
    { id: "vehicules", label: "Véhicules" },
    { id: "conditions", label: "Conditions de vente" },
    { id: "prix-client", label: "Prix proposé par le client" },
    { id: "compte", label: "Mon compte" },
  ];
  const nbZones = (zones ?? []).length;
  const nbVehicules = (vehicules ?? []).length;

  return (
    <div className="pf">
      {/* En-tête : l'entreprise en un coup d'œil */}
      <header className="pf-tete">
        <span className="pf-avatar">{initiales(transporteur.raison_sociale)}</span>
        <div className="min-w-0">
          <h1>{transporteur.raison_sociale}</h1>
          <p>
            <span className="pf-ok">Compte vérifié</span>
            <a href="#zones"><b>{nbZones}</b> zone{nbZones > 1 ? "s" : ""}</a>
            <a href="#vehicules"><b>{nbVehicules}</b> véhicule{nbVehicules > 1 ? "s" : ""}</a>
            <span><b>{transporteur.nb_missions ?? 0}</b> mission{(transporteur.nb_missions ?? 0) > 1 ? "s" : ""} réalisée{(transporteur.nb_missions ?? 0) > 1 ? "s" : ""}</span>
          </p>
        </div>
      </header>

      <div className="pf-grille">
        {/* Sommaire : reste visible pendant le défilement sur ordinateur, défile à l'horizontale sur téléphone */}
        <nav className="pf-sommaire" aria-label="Sections de la page">
          {SECTIONS.map((x, i) => <a key={x.id} href={`#${x.id}`}><i>{i + 1}</i>{x.label}</a>)}
        </nav>

        <div className="pf-contenu">
          <section id="coordonnees">
            <ModifierProfilTransporteur transporteurId={user.id} initial={{
              raison_sociale: transporteur.raison_sociale, siren: transporteur.siren, licence_transport: transporteur.licence_transport,
              departement_siege: transporteur.departement_siege, secteur: transporteur.secteur,
              nom: profil?.nom ?? null, telephone: profil?.telephone ?? null, email: profil?.email ?? null,
            }} />
          </section>
          <section id="zones"><GererZones transporteurId={user.id} zones={(zones ?? []) as any[]} /></section>
          <section id="depot">
            <ParametresDevis transporteurId={user.id} initial={{
              depot_adresse: transporteur.depot_adresse ?? null, cout_km: transporteur.cout_km ?? null, cout_heure: transporteur.cout_heure ?? null,
              cout_nuit: transporteur.cout_nuit ?? null, cout_immobilisation: transporteur.cout_immobilisation ?? null, marge_pct: transporteur.marge_pct ?? null,
            }} />
          </section>
          <section id="vehicules"><GererVehicules transporteurId={user.id} vehicules={(vehicules ?? []) as any[]} /></section>
          <section id="conditions"><CgvForm transporteurId={user.id} initial={transporteur.cgv ?? null} /></section>
          <section id="prix-client"><ReglageContreOffre transporteurId={user.id} initial={Number((reglage as any)?.contre_offre_auto ?? 0)} /></section>

          {FEATURES.retours && (
            <div className="card">
              <h2 className="h-display text-2xl mb-2">Retours à vide</h2>
              <p className="text-[14px] text-[#5b5f68] mb-4">Publiez un trajet retour à prix fixe et validez les réservations depuis la page dédiée.</p>
              <Link href="/pro/retours" className="btn-primary">Gérer mes retours à vide</Link>
            </div>
          )}

          <section id="compte"><DemanderSuppression transporteurId={user.id} dejaDemandee={transporteur.suppression_demandee_at ?? null} /></section>
        </div>
      </div>
    </div>
  );
}
