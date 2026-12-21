import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur, dateFuture } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { fraisPayesParClient, ORGANISMES_PUBLICS } from "@/lib/frais";
import { MasquerDemande } from "@/app/pro/masquer";
import { jour, pluriel, Trajet, Vide } from "../ui";

export const metadata = { title: "Demandes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ORGANISME: Record<string, string> = { ecole: "école", association: "association", cse: "CSE ou entreprise", mariage: "mariage ou famille", club: "club sportif", collectivite: "collectivité" };

// Accueil transporteur de l'appli : le retour à vide en tête, puis les demandes à chiffrer.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppPro() {
  const ctx = await contexteTransporteur();
  if (!ctx) redirect("/login?next=/app/pro");
  const { user, transporteur } = ctx;
  if (!transporteur) {
    return <main className="appli-corps"><Vide titre="Espace transporteur" texte="Recevez les demandes d'autocar de votre secteur et répondez avec votre prix." href="/pro?complet=1" bouton="Inscrire mon entreprise" /></main>;
  }
  if (transporteur.statut !== "valide") {
    return <main className="appli-corps"><Vide titre={transporteur.statut === "suspendu" ? "Compte suspendu" : "Compte en cours de validation"} texte={transporteur.statut === "suspendu" ? "Votre accès aux demandes est suspendu. Contactez-nous pour en savoir plus." : "Nous vérifions votre titre d'exercice et votre RC Pro. Vous recevez un e-mail dès l'activation."} /></main>;
  }

  const supabase = await createClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ data: leads }, { data: zones }, { data: mesOffres }, { data: masquees }] = await Promise.all([
    supabase.from("demandes").select("*").eq("statut", "ouverte").order("date_aller", { ascending: true }),
    supabase.from("transporteur_zones").select("departement").eq("transporteur_id", user.id),
    supabase.from("offres").select("demande_id").eq("transporteur_id", user.id),
    supabase.from("demandes_masquees").select("demande_id").eq("transporteur_id", user.id),
  ]);
  const depts = ((zones ?? []) as any[]).map((z) => z.departement);
  const repondu = new Set(((mesOffres ?? []) as any[]).map((o) => o.demande_id));
  const masquee = new Set(((masquees ?? []) as any[]).map((m) => m.demande_id));
  const now = Date.now();
  const L = ((leads ?? []) as any[]).filter((d) => dateFuture(d.date_aller) && !repondu.has(d.id) && !masquee.has(d.id)
    && !(d.mode === "enchere" && d.enchere_fin && new Date(d.enchere_fin).getTime() <= now));

  // Groupes en alerte au départ des zones du transporteur : un simple total, lu côté serveur
  let nbAlertes = 0;
  if (FEATURES.retours && depts.length) {
    const { count } = await createAdminClient().from("alertes_retour").select("id", { count: "exact", head: true })
      .eq("active", true).gte("date_fin", aujourdhui).in("depart_departement", depts);
    nbAlertes = count ?? 0;
  }

  return (
    <main className="appli-corps">
      {FEATURES.retours && (
        <section className="appli-carte sombre">
          <p className="appli-trajet">Un autocar rentre à vide ?</p>
          <p className="appli-sous">
            Publiez le trajet. {nbAlertes > 0 ? `${pluriel(nbAlertes, "groupe")} ${nbAlertes > 1 ? "ont" : "a"} une alerte dans vos zones. ` : ""}
            {FEATURES.fraisService ? "DealBus ne prend rien sur votre prix." : "Un groupe le réserve en entier."}
          </p>
          <Link href="/app/pro/retours" className="appli-btn">Publier un retour à vide</Link>
        </section>
      )}

      <h1 className="appli-titre">{L.length ? "Demandes dans vos zones" : "Aucune demande à chiffrer"}</h1>
      {!L.length && <p className="appli-sous">Vous recevez un e-mail dès qu&apos;un groupe publie une demande dans vos zones.</p>}

      {L.map((d) => {
        const neuve = now - new Date(d.created_at).getTime() < 24 * 3600 * 1000;
        const nature = d.type_trajet === "aller_simple" ? "Aller simple" : d.type_trajet === "circuit" ? "Circuit" : d.date_retour && d.date_retour !== d.date_aller ? `Séjour jusqu'au ${jour(d.date_retour)}` : "Aller-retour journée";
        return (
          <section key={d.id} className={`appli-carte ${neuve ? "neuve" : ""}`}>
            {neuve && <div className="appli-ligne"><span className="appli-puce">Nouvelle</span></div>}
            <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
            <p className="appli-sous">{jour(d.date_aller)} · {pluriel(d.passagers, "passager")}{ORGANISME[d.organisme ?? ""] ? ` · ${ORGANISME[d.organisme]}` : ""}</p>
            <div className="appli-infos">
              <span className="appli-tag">{nature}</span>
              {d.mode === "enchere" && <span className="appli-tag info">Enchère</span>}
              {ORGANISMES_PUBLICS.includes(d.organisme ?? "") && <span className="appli-tag">Mandat administratif</span>}
              {fraisPayesParClient(d.organisme) && <span className="appli-tag ok">Sans commission</span>}
              {!depts.includes(d.depart_departement ?? "") && <span className="appli-tag info">Hors de vos zones</span>}
            </div>
            <Link href={`/pro/leads/${d.id}`} className={`appli-btn ${neuve ? "" : "clair"}`}>Faire une offre</Link>
            <MasquerDemande transporteurId={user.id} demandeId={d.id} />
          </section>
        );
      })}
    </main>
  );
}
