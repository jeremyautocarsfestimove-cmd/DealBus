import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { RetourVide } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import { ville } from "@/lib/pro";
import { ReserverRetour } from "./reserver";
import { retoursConfirmes } from "@/lib/retours-confirmes";
import { SupprimerMotif } from "../supprimer";
import { MOTIFS_RESERVATION } from "@/lib/motifs";
import { Ic, Trajet, heure, jour } from "../ui";

export const metadata = { title: "Prix réduits", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Prix réduits » (maquette validée, écran 5) : les autocars qui rentrent à vide, et l'alerte.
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
  const confirmes = user ? await retoursConfirmes(user.id) : [];
  const resa = new Map((resas ?? []).map((r) => [r.retour_id, r]));
  const liste = (retours ?? []) as RetourVide[];
  const prix = (p: number) => (FEATURES.fraisService ? euros(calculFrais(Number(p)).total) : euros(Number(p)));

  return (
    <>
      <div className="titre-page"><h1>Prix réduits</h1><Link href="/app/alerte" className="plus" aria-label="Créer une alerte"><Ic n="cloche" /></Link></div>
      <main className="corps">
        <p className="intro">Un autocar rentre à vide : vous le réservez en entier, à prix fixe{FEATURES.fraisService ? ", frais de service inclus" : ""}.</p>

        {confirmes.map((c) => {
          const tel = c.transporteur.telephone.replace(/\s/g, "");
          return (
            <section key={c.id} className="bloc fort">
              <div className="ligne"><span className="pu vert">Trajet confirmé</span><span className="px">{euros(c.prix_fixe)}</span></div>
              <Trajet de={c.depart} vers={c.arrivee} />
              <span className="s">{jour(c.date_dispo)}{c.heure_apres ? ` · après ${heure(c.heure_apres)}` : ""} · {c.places} places</span>
              <div className="recap"><div className="ligne"><span>{c.transporteur.raison_sociale || "Votre transporteur"}<small>{[c.transporteur.nom, c.transporteur.telephone, c.transporteur.email].filter(Boolean).join(" · ")}</small></span></div></div>
              <div className="duo">
                {tel ? <a href={`tel:${tel}`} className="btn clair">Appeler</a> : <span className="btn clair off">Pas de téléphone</span>}
                {c.transporteur.email ? <a href={`mailto:${c.transporteur.email}`} className="btn clair">Écrire</a> : <span />}
              </div>
              <span className="s">Le prix se règle directement au transporteur.</span>
              {c.annulation_en_cours ? <span className="s">Annulation demandée : DealBus examine le motif.</span>
                : c.mission_id ? <SupprimerMotif url={`/api/missions/${c.mission_id}/cancel`} corps={{}} motifs={MOTIFS_RESERVATION} bouton="Annuler ce trajet" valider="Demander l'annulation"
                  aide="Ce trajet est confirmé : DealBus examine votre motif et prévient le transporteur. D'ici là, il reste prévu." /> : null}
            </section>
          );
        })}

        {liste.map((r) => {
          const x = resa.get(r.id);
          return (
            <section key={r.id} className="bloc">
              <div className="tete-t"><span className="g"><Trajet de={r.depart_adresse} vers={r.arrivee_adresse} /><span className="s">{jour(r.date_dispo)}</span></span><span className="px">{prix(r.prix_fixe)}</span></div>
              <div className="inclus"><span className="v">Vérifié</span><span>{r.places} places</span>{r.heure_apres ? <span>Après {heure(r.heure_apres)}</span> : null}{Number(r.perimetre_km) > 0 ? <span>Lieu en chemin possible</span> : null}</div>
              {r.statut === "demande_recue" && (!x || ["refusee", "annulee"].includes(x.statut)) ? <span className="pu bleu">Déjà demandé par un autre groupe</span> :
              <ReserverRetour retourId={r.id} reservationId={x?.id ?? null} prixTransport={Number(r.prix_fixe)} titre={`${ville(r.depart_adresse)} → ${ville(r.arrivee_adresse)}`} perimetre={Number(r.perimetre_km ?? 0)} de={ville(r.depart_adresse)} vers={ville(r.arrivee_adresse)}
                initial={x?.statut === "annulee" ? "idle" : (x?.statut as "en_attente" | "a_payer" | "validee" | "refusee" | undefined) ?? "idle"} />}
            </section>
          );
        })}
        {!liste.length && <p className="s c">Aucun trajet publié pour le moment.</p>}

        <Link href="/app/alerte" className="alerte">
          <Ic n="cloche" />
          <span><b>{alertes ? `${alertes} alerte${alertes > 1 ? "s" : ""} en cours` : "Pas le bon trajet ?"}</b><br />{alertes ? "Voir ou modifier mes alertes." : "Créez une alerte, vous êtes prévenu dès qu'un autocar correspond."}</span>
          <Ic n="droite" />
        </Link>
      </main>
    </>
  );
}
