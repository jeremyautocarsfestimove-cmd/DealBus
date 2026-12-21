import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { RetourVide } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import { ReserverRetourButton } from "@/app/retours/reserver-button";
import { jour, Trajet } from "../ui";

export const metadata = { title: "Retours à vide", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Prix fixes » de l'appli : les autocars qui rentrent à vide, et l'alerte.
export default async function AppRetours() {
  if (!FEATURES.retours) redirect("/app");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [{ data: retours }, { data: resas }, { count: alertes }] = await Promise.all([
    supabase.from("retours_vide").select("*").in("statut", ["publie", "demande_recue"]).gte("date_dispo", aujourdhui).order("date_dispo", { ascending: true }),
    user ? supabase.from("reservations_retour").select("id, retour_id, statut").eq("client_id", user.id) : Promise.resolve({ data: [] as { id: string; retour_id: string; statut: string }[] }),
    user ? supabase.from("alertes_retour").select("id", { count: "exact", head: true }).eq("client_id", user.id).eq("active", true).gte("date_fin", aujourdhui) : Promise.resolve({ count: 0 }),
  ]);
  const resa = new Map((resas ?? []).map((r) => [r.retour_id, r]));
  const liste = (retours ?? []) as RetourVide[];
  const prix = (p: number) => (FEATURES.fraisService ? euros(calculFrais(Number(p)).total) : euros(Number(p)));

  return (
    <main className="appli-corps">
      <h1 className="appli-titre">Un autocar rentre à vide. Profitez du trajet.</h1>
      <p className="appli-sous">
        Prix pour l&apos;autocar entier{FEATURES.fraisService ? ", frais de service inclus. Vous payez les frais quand le transporteur a accepté" : ". Le transporteur valide avant confirmation"}.
      </p>

      <section className="appli-carte neuve">
        <p className="appli-trajet">{alertes ? `${alertes} alerte${alertes > 1 ? "s" : ""} en cours` : "Aucun trajet ne vous convient ?"}</p>
        <p className="appli-sous">Indiquez votre trajet et votre période. Vous êtes prévenu par e-mail dès qu&apos;un autocar correspond.</p>
        <Link href="/app/alerte" className="appli-btn">{alertes ? "Voir mes alertes" : "Créer une alerte"}</Link>
      </section>

      {liste.map((r) => {
        const x = resa.get(r.id);
        return (
          <section key={r.id} className="appli-carte">
            <div className="appli-ligne"><Trajet de={r.depart_adresse} vers={r.arrivee_adresse} /><span className="appli-prix grand">{prix(r.prix_fixe)}</span></div>
            <p className="appli-sous">{jour(r.date_dispo)}{r.heure_apres ? ` · départ après ${String(r.heure_apres).slice(0, 5).replace(":", " h ")}` : ""}</p>
            <div className="appli-infos"><span className="appli-tag ok">Transporteur vérifié</span><span className="appli-tag">{r.places} places</span></div>
            <ReserverRetourButton retourId={r.id} reservationId={x?.id ?? null} prixTransport={Number(r.prix_fixe)}
              initialStatut={(x?.statut as "en_attente" | "a_payer" | "validee" | "refusee" | undefined) ?? "idle"} />
          </section>
        );
      })}
      {!liste.length && <p className="appli-sous" style={{ textAlign: "center" }}>Aucun trajet publié pour le moment.</p>}
      <Link href="/demande" className="appli-lien gris">Ou demander un devis à date fixe</Link>
    </main>
  );
}
