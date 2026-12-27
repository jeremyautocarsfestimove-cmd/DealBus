import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Demande } from "@/lib/types";
import { demandeActive } from "@/lib/demandes";
import { calculFrais, euros, fraisPayesParClient } from "@/lib/frais";
import { Ic, Suivi, Trajet, Vide, jour, pluriel } from "../ui";

export const metadata = { title: "Mes demandes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Mes demandes » (maquette validée, écran 4) : une carte par demande, son suivi, l'action à faire.
export default async function AppDemandes({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/app/connexion?vue=connexion&next=/app/demandes");

  const { data: demandes } = await supabase.from("demandes").select("*").eq("client_id", user.id).order("created_at", { ascending: false });
  const D = (demandes ?? []) as Demande[];
  const [{ data: missions }, { data: offres }] = await Promise.all([
    supabase.from("missions").select("demande_id, statut, transporteur:transporteurs(raison_sociale)").eq("client_id", user.id),
    D.length
      ? supabase.from("offres").select("demande_id, prix_ttc, statut").in("demande_id", D.map((d) => d.id))
      : Promise.resolve({ data: [] as { demande_id: string; prix_ttc: number; statut: string }[] }),
  ]);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const mission = new Map(((missions ?? []) as any[]).filter((m) => m.demande_id).map((m) => [m.demande_id as string, m]));
  const parDemande = new Map<string, { nb: number; min: number | null }>();
  for (const o of offres ?? []) {
    if (o.statut === "non_retenue") continue;
    const r = parDemande.get(o.demande_id) ?? { nb: 0, min: null };
    r.nb += 1;
    const p = Number(o.prix_ttc);
    if (p > 0 && (r.min === null || p < r.min)) r.min = p;
    parDemande.set(o.demande_id, r);
  }
  const actives = D.filter(demandeActive);
  const passees = D.filter((d) => !demandeActive(d));
  const voirPassees = vue === "passees";
  const sous = (d: Demande) => `${jour(d.date_aller)} · ${pluriel(d.passagers, "passager")}${d.type_trajet === "aller_retour" ? " · aller-retour" : ""}`;

  return (
    <>
      <div className="titre-page"><h1>Mes demandes</h1><Link href="/app/devis" className="plus" aria-label="Nouvelle demande de devis"><Ic n="plus" /></Link></div>
      <main className="corps">
        <div className="onglets">
          <Link href="/app/demandes" className={voirPassees ? "" : "on"}>En cours · {actives.length}</Link>
          <Link href="/app/demandes?vue=passees" className={voirPassees ? "on" : ""}>Passées · {passees.length}</Link>
        </div>

        {!voirPassees && actives.map((d) => {
          const o = parDemande.get(d.id);
          const m = mission.get(d.id);
          if (m) {
            const annulee = m.statut === "annulee";
            return (
              <Link key={d.id} href={`/app/demandes/${d.id}`} className="bloc">
                <span className="ligne"><span className={`pu ${annulee ? "bleu" : "vert"}`}>{annulee ? "Annulée" : "Réservée"}</span><span className="s">{m.transporteur?.raison_sociale ?? ""}</span></span>
                <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
                <span className="s">{sous(d)}</span>
                {!annulee && <Suivi etape={2} />}
                <span className="btn clair">Voir ma réservation</span>
              </Link>
            );
          }
          if (o?.nb) {
            return (
              <Link key={d.id} href={`/app/demandes/${d.id}`} className="bloc fort">
                <span className="ligne"><span className="pu or">{pluriel(o.nb, "offre")} reçue{o.nb > 1 ? "s" : ""}</span></span>
                <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
                <span className="s">{sous(d)}</span>
                <Suivi etape={1} />
                {o.min !== null && <span className="ligne"><span className="s">Meilleure offre</span><span className="px" style={{ color: "var(--orange-t)" }}>{fraisPayesParClient(d.organisme) ? euros(calculFrais(o.min).total) : euros(o.min)}</span></span>}
                <span className="btn">Comparer les offres</span>
              </Link>
            );
          }
          return (
            <Link key={d.id} href={`/app/demandes/${d.id}`} className="bloc">
              <span className="ligne"><span className="pu bleu">En attente d&apos;offres</span><span className="s">Envoyée le {new Date(d.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></span>
              <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
              <span className="s">{sous(d)}</span>
              <Suivi etape={0} />
              <span className="lien2">Modifier ma demande</span>
            </Link>
          );
        })}
        {!voirPassees && !actives.length && <Vide titre="Aucune demande en cours" texte="Décrivez votre voyage, les transporteurs de votre région vous envoient leur prix." href="/app/devis" bouton="Demander un devis" />}

        {voirPassees && passees.map((d) => (
          <Link key={d.id} href={`/app/demandes/${d.id}`} className="bloc">
            <span className="ligne"><span className="pu bleu">{mission.get(d.id) ? "Voyage passé" : d.statut === "annulee" ? "Annulée" : "Close"}</span></span>
            <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
            <span className="s">{sous(d)}</span>
          </Link>
        ))}
        {voirPassees && !passees.length && <p className="s c">Aucune demande passée.</p>}
      </main>
    </>
  );
}
