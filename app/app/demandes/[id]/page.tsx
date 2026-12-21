import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Demande, Offre, TransporteurAnonyme } from "@/lib/types";
import { INCLUS } from "@/lib/assistant-demande";
import { calculFrais, euros, fraisPayesParClient } from "@/lib/frais";
import { PayerFrais } from "@/components/PayerFrais";
import { RetenirOffre } from "@/app/mes-demandes/[id]/client-actions";
import { EcranOk, jour, pluriel, Trajet, Vide } from "../../ui";

export const metadata = { title: "Ma demande", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// Écran d'une demande dans l'appli : les offres à comparer, ou la réservation une fois le transporteur choisi.
// La messagerie, la modification et l'annulation restent sur la fiche complète.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppDemande({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/app/demandes/${id}`);

  const { data: demande } = await supabase.from("demandes").select("*").eq("id", id).maybeSingle();
  if (!demande) {
    return <main className="appli-corps"><Vide titre="Demande introuvable" texte="Elle n'existe pas ou n'est pas rattachée à ce compte." href="/app/demandes" bouton="Voir mes demandes" /></main>;
  }
  const d = demande as Demande;
  const complet = `/mes-demandes/${id}?complet=1`;
  const resume = `${jour(d.date_aller)} · ${pluriel(d.passagers, "passager")}${d.type_trajet === "aller_retour" ? " · aller-retour" : d.type_trajet === "circuit" ? " · circuit" : ""}`;

  const { data: mission } = await supabase.from("missions")
    .select("id, statut, prix_final, frais_client_ttc, transporteur_id, transporteur:transporteurs(raison_sociale)")
    .eq("demande_id", id).maybeSingle() as { data: any };

  if (mission) {
    const { data: contact } = await supabase.from("profiles").select("nom, telephone, email").eq("id", mission.transporteur_id).maybeSingle();
    const annulee = mission.statut === "annulee";
    return (
      <EcranOk
        titre={annulee ? "Réservation annulée" : "Réservation confirmée"}
        texte={annulee ? "Cette réservation a été annulée." : "Vous êtes en relation avec le transporteur. Vous réglez le transport directement avec lui."}>
        <section className="appli-carte">
          <p className="appli-trajet">{mission.transporteur?.raison_sociale ?? "Votre transporteur"}</p>
          <p className="appli-sous">{[contact?.nom, contact?.email, contact?.telephone].filter(Boolean).join(" · ")}</p>
          <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
          <p className="appli-sous">{resume}</p>
          {mission.frais_client_ttc ? (
            <div className="appli-ligne appli-total"><span>Frais de service payés</span><strong>{euros(Number(mission.frais_client_ttc))}</strong></div>
          ) : null}
          <div className={`appli-ligne ${mission.frais_client_ttc ? "" : "appli-total"}`}><span>À régler au transporteur</span><span className="appli-prix grand">{euros(Number(mission.prix_final))}</span></div>
        </section>
        <Link href={complet} className="appli-btn">Écrire au transporteur</Link>
        <Link href={complet} className="appli-lien gris">Annuler ou donner mon avis</Link>
      </EcranOk>
    );
  }

  if (d.statut !== "ouverte") {
    return <main className="appli-corps"><Vide titre="Demande close" texte={d.statut === "annulee" ? "Cette demande a été annulée." : "Cette demande a été close sans sélection."} href="/demande" bouton="Nouvelle demande de devis" /></main>;
  }
  if (d.mode === "enchere") {
    return <main className="appli-corps"><div><Trajet de={d.depart_adresse} vers={d.arrivee_adresse} /><p className="appli-sous">{resume}</p></div><Vide titre="Enchère en direct" texte="Les transporteurs proposent leur prix en temps réel." href={complet} bouton="Suivre l'enchère" /></main>;
  }

  const { data: offres } = await supabase.from("offres").select("*").eq("demande_id", id).order("prix_ttc", { ascending: true });
  const ids = (offres ?? []).map((o) => o.transporteur_id);
  const { data: transporteurs } = ids.length ? await supabase.from("transporteurs_anonymes").select("*").in("id", ids) : { data: [] };
  const parId = new Map((transporteurs ?? []).map((t) => [t.id, t]));
  const liste = ((offres ?? []) as Offre[]).filter((o) => o.statut !== "non_retenue").map((o) => ({ ...o, transporteur: (parId.get(o.transporteur_id) ?? null) as TransporteurAnonyme | null }));
  const enLigne = fraisPayesParClient(d.organisme);

  return (
    <main className="appli-corps">
      <div>
        <div className="appli-ligne"><Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />{liste.length > 0 && <span className="appli-puce">{pluriel(liste.length, "offre")}</span>}</div>
        <p className="appli-sous">{resume} · demande n° {d.numero}</p>
      </div>

      {liste.map((o, i) => {
        const prix = Number(o.prix_ttc);
        const f = calculFrais(prix);
        const conditions = [o.conditions, o.transporteur?.cgv].filter(Boolean).join("\n\n");
        return (
          <section key={o.id} className="appli-carte">
            <div className="appli-ligne">
              <p className="appli-trajet">Offre {LETTRES[i] ?? i + 1}</p>
              <span className="appli-prix grand">{enLigne ? euros(f.total) : euros(prix)} <small>TTC</small></span>
            </div>
            {enLigne && <p className="appli-sous">Transport {euros(prix)} + frais de service {euros(f.ttc)}</p>}
            <div className="appli-infos">
              <span className="appli-tag ok">Transporteur vérifié</span>
              <span className="appli-tag">{o.vehicule_places} places</span>
              {o.transporteur?.note_moyenne ? <span className="appli-tag">★ {o.transporteur.note_moyenne}/5 · {o.transporteur.nb_avis} avis</span> : null}
              {(o.inclus ?? []).map((x) => <span key={x} className="appli-tag">{INCLUS.find((k) => k.id === x)?.label ?? x}</span>)}
            </div>
            <p className="appli-sous">{o.vehicule_type}{o.vehicule_annee ? ` de ${o.vehicule_annee}` : ""}{o.transporteur?.departement_siege ? ` · transporteur du ${o.transporteur.departement_siege}` : ""}</p>
            {conditions && <details><summary>Conditions du transporteur</summary><div>{conditions}</div></details>}
            {enLigne ? <PayerFrais cible="offre" id={o.id} prixTransport={prix} /> : <RetenirOffre offreId={o.id} />}
            <Link href={complet} className="appli-lien gris">Poser une question</Link>
          </section>
        );
      })}

      {!liste.length && (
        <>
          <Vide titre="En attente d'offres" texte="Votre demande est diffusée aux transporteurs de votre région. Vous recevez un e-mail à chaque offre." />
          <Link href={complet} className="appli-btn clair">Modifier ou annuler ma demande</Link>
        </>
      )}
      {liste.length > 0 && <p className="appli-sous" style={{ textAlign: "center" }}>Le nom et les coordonnées du transporteur s&apos;affichent après la réservation.</p>}
    </main>
  );
}
