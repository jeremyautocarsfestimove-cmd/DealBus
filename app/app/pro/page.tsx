import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur, dateFuture, eur, jourCourt as jourMission } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { fraisPayesParClient, ORGANISMES_PUBLICS } from "@/lib/frais";
import { pointsMarche } from "@/lib/calibration-serveur";
import { fourchetteDepuisDevis } from "@/lib/calibration-prix";
import { gabaritPour } from "@/lib/assistant-demande";
import { LogoDealbus } from "../logo";
import { Cloche } from "../cloche";
import { MasquerDemande } from "@/app/pro/masquer";
import { ActiverModeApp } from "../activer";
import { Ic, Trajet, Vide, jour, pluriel } from "../ui";

export const metadata = { title: "Demandes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ORGANISME: Record<string, string> = { ecole: "école", association: "association", cse: "CSE ou entreprise", mariage: "mariage ou famille", club: "club sportif", collectivite: "collectivité" };

// Accueil transporteur de l'appli (maquette validée) : le point du jour en une phrase,
// le retour à vide en tête, puis les demandes à chiffrer avec leur repère de prix.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppPro() {
  const ctx = await contexteTransporteur();
  if (!ctx) redirect("/app/connexion?vue=connexion&next=/app/pro");
  const { user, transporteur, compteurs } = ctx;
  if (!transporteur) {
    return <main className="corps"><ActiverModeApp role={null} /><Vide titre="Espace transporteur" texte="Recevez les demandes d'autocar de votre secteur et répondez avec votre prix." href="/app/pro/inscription" bouton="Inscrire mon entreprise" /></main>;
  }
  if (transporteur.statut !== "valide") {
    return <main className="corps"><Vide titre={transporteur.statut === "suspendu" ? "Compte suspendu" : "Compte en cours de validation"} texte={transporteur.statut === "suspendu" ? "Votre accès aux demandes est suspendu. Contactez-nous pour en savoir plus." : "Nous vérifions votre titre d'exercice et votre RC Pro. Vous recevez un e-mail dès l'activation."} /></main>;
  }

  const supabase = await createClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ data: leads }, { data: zones }, { data: mesOffres }, { data: masquees }, { data: missions }] = await Promise.all([
    supabase.from("demandes").select("*").eq("statut", "ouverte").order("date_aller", { ascending: true }),
    supabase.from("transporteur_zones").select("departement").eq("transporteur_id", user.id),
    supabase.from("offres").select("demande_id").eq("transporteur_id", user.id),
    supabase.from("demandes_masquees").select("demande_id").eq("transporteur_id", user.id),
    supabase.from("missions").select("statut, demande:demandes(date_aller)").eq("transporteur_id", user.id).eq("statut", "a_venir"),
  ]);
  const depts = ((zones ?? []) as any[]).map((z) => z.departement);
  const repondu = new Set(((mesOffres ?? []) as any[]).map((o) => o.demande_id));
  const masquee = new Set(((masquees ?? []) as any[]).map((m) => m.demande_id));
  const now = Date.now();
  const L = ((leads ?? []) as any[]).filter((d) => dateFuture(d.date_aller) && !repondu.has(d.id) && !masquee.has(d.id)
    && !(d.mode === "enchere" && d.enchere_fin && new Date(d.enchere_fin).getTime() <= now));
  const prochaine = ((missions ?? []) as any[]).map((m) => m.demande?.date_aller).filter((x) => x && dateFuture(x)).sort()[0];
  const points = await pointsMarche().catch(() => []);

  // Groupes en alerte au départ des zones du transporteur : un simple total, lu côté serveur
  let nbAlertes = 0;
  if (FEATURES.retours && depts.length) {
    const { count } = await createAdminClient().from("alertes_retour").select("id", { count: "exact", head: true })
      .eq("active", true).gte("date_fin", aujourdhui).in("depart_departement", depts);
    nbAlertes = count ?? 0;
  }
  const nbMissions = compteurs?.missions ?? 0, nbOffres = compteurs?.offres ?? 0;

  return (
    <>
      <header className="hero">
        <div className="ligne"><div className="marque"><LogoDealbus className="o-lg" /><span className="pro">Pro</span></div><Cloche /></div>
        <h1>Bonjour,<br />{transporteur.raison_sociale}</h1>
        <p className="point">
          <b>{pluriel(L.length, "demande")}</b> à chiffrer.
          {(nbOffres > 0 || nbMissions > 0) && " "}
          {nbOffres > 0 && <Link href="/app/pro/offres"><b>{pluriel(nbOffres, "offre")}</b> en attente</Link>}
          {nbOffres > 0 && nbMissions > 0 && " et "}
          {nbMissions > 0 && <Link href="/app/pro/missions"><b>{pluriel(nbMissions, "mission")}</b>{prochaine ? ` le ${jourMission(prochaine)}` : " à venir"}</Link>}
          {(nbOffres > 0 || nbMissions > 0) && "."}
        </p>
      </header>
      <main className="corps">
        {FEATURES.retours && (
          <Link href="/app/pro/retours" className="alerte">
            <Ic n="retour" />
            <span><b>Un autocar rentre à vide ?</b><br />{nbAlertes > 0 ? `${pluriel(nbAlertes, "groupe")} ${nbAlertes > 1 ? "ont" : "a"} une alerte dans vos zones.` : "Publiez le trajet, un groupe le réserve en entier."}</span>
            <Ic n="droite" />
          </Link>
        )}

        <h2>{L.length ? "Demandes dans vos zones" : "Aucune demande à chiffrer"}</h2>
        {!L.length && <p className="s">Vous recevez un e-mail dès qu&apos;un groupe publie une demande dans vos zones.</p>}

        {L.map((d) => {
          const neuve = now - new Date(d.created_at).getTime() < 24 * 3600 * 1000;
          const nature = d.type_trajet === "aller_simple" ? "Aller simple" : d.type_trajet === "circuit" ? "Circuit" : d.date_retour && d.date_retour !== d.date_aller ? `Séjour jusqu'au ${jour(d.date_retour)}` : "Aller-retour journée";
          const km = d.distance_km ? Number(d.distance_km) : null;
          const rep = km ? fourchetteDepuisDevis(points, km, d.type_trajet, gabaritPour(d.passagers)?.nbVehicules ?? 1) : null;
          return (
            <section key={d.id} className={`bloc ${neuve ? "fort" : ""}`}>
              {neuve && <span className="ligne"><span className="pu or">Nouvelle</span></span>}
              <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
              <span className="s">{jour(d.date_aller)} · {pluriel(d.passagers, "passager")}{ORGANISME[d.organisme ?? ""] ? ` · ${ORGANISME[d.organisme]}` : ""}</span>
              <div className="inclus">
                <span>{nature}</span>
                {d.mode === "enchere" && <span>Enchère</span>}
                {ORGANISMES_PUBLICS.includes(d.organisme ?? "") && <span>Mandat administratif</span>}
                {fraisPayesParClient(d.organisme) && <span className="v">Sans commission</span>}
                {!depts.includes(d.depart_departement ?? "") && <span>Hors de vos zones</span>}
              </div>
              <div className="bas-t">
                <span className="s">{rep ? <>Repère : <b className="n">{eur(rep.min)} à {eur(rep.max)}</b></> : ""}</span>
                <Link href={`/app/pro/offre/${d.id}`} className="mini">Faire une offre</Link>
              </div>
              <MasquerDemande transporteurId={user.id} demandeId={d.id} />
            </section>
          );
        })}
      </main>
    </>
  );
}
