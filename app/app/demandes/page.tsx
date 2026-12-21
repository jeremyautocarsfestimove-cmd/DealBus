import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Demande } from "@/lib/types";
import { demandeActive } from "@/lib/demandes";
import { calculFrais, euros, fraisPayesParClient } from "@/lib/frais";
import { jour, pluriel, Trajet, Vide } from "../ui";

export const metadata = { title: "Mes demandes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Vos demandes » de l'appli : une carte par demande, l'action à faire en bouton.
export default async function AppDemandes() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/demandes");

  const { data: demandes } = await supabase.from("demandes").select("*").eq("client_id", user.id).order("created_at", { ascending: false });
  const D = (demandes ?? []) as Demande[];
  const [{ data: missions }, { data: offres }] = await Promise.all([
    supabase.from("missions").select("demande_id, statut").eq("client_id", user.id),
    D.length
      ? supabase.from("offres").select("demande_id, prix_ttc, statut").in("demande_id", D.map((d) => d.id))
      : Promise.resolve({ data: [] as { demande_id: string; prix_ttc: number; statut: string }[] }),
  ]);
  const mission = new Map((missions ?? []).filter((m) => m.demande_id).map((m) => [m.demande_id as string, m.statut as string]));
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
  const archives = D.filter((d) => !demandeActive(d));

  return (
    <main className="appli-corps">
      <h1 className="appli-titre">Vos demandes</h1>
      {actives.map((d) => {
        const o = parDemande.get(d.id);
        const m = mission.get(d.id);
        const sous = `${jour(d.date_aller)} · ${pluriel(d.passagers, "passager")}`;
        if (m) {
          return (
            <section key={d.id} className="appli-carte">
              <div className="appli-ligne"><span className={`appli-tag ${m === "annulee" ? "alerte" : "ok"}`}>{m === "annulee" ? "Réservation annulée" : "Transporteur réservé"}</span></div>
              <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
              <p className="appli-sous">{sous}</p>
              <Link href={`/app/demandes/${d.id}`} className="appli-btn clair">Voir ma réservation</Link>
            </section>
          );
        }
        if (o?.nb) {
          const des = o.min === null ? null : fraisPayesParClient(d.organisme) ? euros(calculFrais(o.min).total) : euros(o.min);
          return (
            <section key={d.id} className="appli-carte neuve">
              <div className="appli-ligne"><span className="appli-puce">{pluriel(o.nb, "offre")} reçue{o.nb > 1 ? "s" : ""}</span>{des && <span className="appli-sous">dès {des}</span>}</div>
              <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
              <p className="appli-sous">{sous}</p>
              <Link href={`/app/demandes/${d.id}`} className="appli-btn">Comparer les offres</Link>
            </section>
          );
        }
        return (
          <section key={d.id} className="appli-carte">
            <div className="appli-ligne"><span className="appli-tag info">En attente d&apos;offres</span><span className="appli-sous">Envoyée le {new Date(d.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span></div>
            <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
            <p className="appli-sous">{sous}</p>
            <Link href={`/app/demandes/${d.id}`} className="appli-lien gris">Modifiable tant qu&apos;aucune offre n&apos;est arrivée</Link>
          </section>
        );
      })}
      {!actives.length && <Vide titre="Aucune demande en cours" texte="Décrivez votre voyage, les transporteurs de votre région vous envoient leur prix." />}
      <Link href="/demande" className="appli-btn creme">Nouvelle demande de devis</Link>
      {archives.length > 0 && (
        <details>
          <summary>Demandes passées ou closes ({archives.length})</summary>
          <ul>
            {archives.map((d) => (
              <li key={d.id}><Link href={`/app/demandes/${d.id}`} className="underline">{jour(d.date_aller)} · {d.depart_adresse} → {d.arrivee_adresse}</Link></li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
