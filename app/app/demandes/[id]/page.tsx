import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Demande, Offre, TransporteurAnonyme } from "@/lib/types";
import { INCLUS } from "@/lib/assistant-demande";
import { calculFrais, euros, fraisPayesParClient } from "@/lib/frais";
import { initiales } from "@/lib/pro";
import { FeuillePayer, RetenirApp } from "../../feuille";
import { ProposerPrix, RetirerProposition } from "../../contre-offre";
import { enAttente, prixMaximum, prixMinimum } from "@/lib/contre-offre";
import { EcranOk, Trajet, Vide, jour, pluriel } from "../../ui";

export const metadata = { title: "Ma demande", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// Écran d'une demande (maquette validée, écran 4) : les offres à comparer, ou la réservation une fois le transporteur choisi.
// La messagerie, la modification et l'annulation restent sur la fiche complète.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppDemande({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=/app/demandes/${id}`);

  const { data: demande } = await supabase.from("demandes").select("*").eq("id", id).maybeSingle();
  if (!demande) {
    return <main className="corps"><Vide titre="Demande introuvable" texte="Elle n'existe pas ou n'est pas rattachée à ce compte." href="/app/demandes" bouton="Voir mes demandes" /></main>;
  }
  const d = demande as Demande;
  const gerer = `/app/demandes/${id}/gerer`;
  const resume = `${jour(d.date_aller)} · ${pluriel(d.passagers, "passager")}${d.type_trajet === "aller_retour" ? " · aller-retour" : d.type_trajet === "circuit" ? " · circuit" : ""}`;
  const Resume = () => <div className="resume"><Trajet de={d.depart_adresse} vers={d.arrivee_adresse} /><span className="s">{resume} · demande n° {d.numero}</span></div>;

  const { data: mission } = await supabase.from("missions")
    .select("id, statut, prix_final, frais_client_ttc, transporteur_id, transporteur:transporteurs(raison_sociale)")
    .eq("demande_id", id).maybeSingle() as { data: any };

  if (mission) {
    const { data: contact } = await supabase.from("profiles").select("nom, telephone, email").eq("id", mission.transporteur_id).maybeSingle();
    const annulee = mission.statut === "annulee";
    const nom = mission.transporteur?.raison_sociale ?? "Votre transporteur";
    return (
      <EcranOk
        titre={annulee ? "Réservation annulée" : "Réservation confirmée"}
        texte={annulee ? "Cette réservation a été annulée." : "Vous êtes en relation avec le transporteur. Il vous envoie son contrat, vous réglez le transport avec lui."}>
        <section className="bloc fort large">
          <div className="offre-t"><span className="av">{initiales(nom)}</span><span className="g"><b>{nom}</b><span className="s">{[contact?.nom, contact?.email].filter(Boolean).join(" · ")}</span></span></div>
          <div className="duo">
            {contact?.telephone ? <a href={`tel:${String(contact.telephone).replace(/\s/g, "")}`} className="btn clair">Appeler</a> : <span />}
            <Link href={`/app/demandes/${id}/messages?t=${mission.transporteur_id}`} className="btn clair">Écrire</Link>
          </div>
          <div className="recap">
            <div className="ligne"><span>{resume}</span></div>
            {mission.frais_client_ttc ? <div className="ligne"><span>Frais de service payés</span><b>{euros(Number(mission.frais_client_ttc))}</b></div> : null}
            <div className="ligne tot"><span>{mission.frais_client_ttc ? "Reste à régler au transporteur" : "À régler au transporteur"}</span><span className="px">{euros(Number(mission.prix_final))}</span></div>
          </div>
        </section>
        <Link href="/app/demandes" className="btn">Voir mes demandes</Link>
        <Link href={gerer} className="petit">Annuler ou donner mon avis</Link>
      </EcranOk>
    );
  }

  if (d.statut !== "ouverte") {
    return <><Resume /><main className="corps"><Vide titre="Demande close" texte={d.statut === "annulee" ? "Cette demande a été annulée." : "Cette demande a été close sans sélection."} href="/app/devis" bouton="Nouvelle demande de devis" /></main></>;
  }
  if (d.mode === "enchere") {
    return <><Resume /><main className="corps"><Vide titre="Enchère en direct" texte="Les transporteurs proposent leur prix en temps réel." href={gerer} bouton="Suivre l'enchère" /></main></>;
  }

  const { data: offres } = await supabase.from("offres").select("*").eq("demande_id", id).order("prix_ttc", { ascending: true });
  const ids = (offres ?? []).map((o) => o.transporteur_id);
  const { data: transporteurs } = ids.length ? await supabase.from("transporteurs_anonymes").select("*").in("id", ids) : { data: [] };
  const parId = new Map((transporteurs ?? []).map((t) => [t.id, t]));
  const liste = ((offres ?? []) as Offre[]).filter((o) => o.statut !== "non_retenue").map((o) => ({ ...o, transporteur: (parId.get(o.transporteur_id) ?? null) as TransporteurAnonyme | null }));
  const enLigne = fraisPayesParClient(d.organisme);
  // Propositions de prix du client : une seule en attente par demande, une seule par offre
  const { data: propositions } = await supabase.from("contre_offres").select("id, offre_id, prix_propose, statut, expire_le").eq("demande_id", id).neq("statut", "retiree") as { data: any[] | null };
  const parOffre = new Map((propositions ?? []).map((c) => [c.offre_id, c]));
  const attente = (propositions ?? []).find(enAttente) ?? null;
  const quand = (iso: string) => new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

  return (
    <>
      <Resume />
      <main className="corps">
        {liste.length > 1 && <div className="tri"><span>{pluriel(liste.length, "offre")} reçue{liste.length > 1 ? "s" : ""}</span><span>Du moins cher au plus cher</span></div>}

        {liste.map((o, i) => {
          const prix = Number(o.prix_ttc);
          const f = calculFrais(prix);
          const conditions = [o.conditions, o.transporteur?.cgv].filter(Boolean).join("\n\n");
          const top = i === 0 && liste.length > 1;
          return (
            <section key={o.id} className={`bloc ${top ? "top" : ""}`}>
              {top && <span className="ruban">Prix le plus bas</span>}
              <div className="offre-t">
                <span className="av">{LETTRES[i] ?? i + 1}</span>
                <span className="g"><b>Offre {LETTRES[i] ?? i + 1}</b><span className="s">{o.vehicule_places} places{o.transporteur?.note_moyenne ? ` · ★ ${o.transporteur.note_moyenne}` : ""}</span></span>
                <span className="px">{enLigne ? euros(f.total) : euros(prix)}</span>
              </div>
              {enLigne && <span className="s">Transport {euros(prix)} + frais {euros(f.ttc)}</span>}
              <div className="inclus">
                <span className="v">Transporteur vérifié</span>
                {(o.inclus ?? []).map((x) => <span key={x}>{INCLUS.find((k) => k.id === x)?.label ?? x}</span>)}
              </div>
              {o.acompte != null && <span className="s">{Number(o.acompte) === 0 ? "Aucun acompte demandé à la réservation." : `Acompte de ${o.acompte} % à la réservation, soit ${euros(Math.round(prix * Number(o.acompte)) / 100)}, réglé au transporteur.`}</span>}
              {conditions && <details><summary>Conditions du transporteur</summary><div>{conditions}</div></details>}
              {(() => {
                if (enLigne) return <FeuillePayer cible="offre" id={o.id} prixTransport={prix} titre={`Réserver l'offre ${LETTRES[i] ?? i + 1}`} />;
                const c = parOffre.get(o.id);
                if (attente && attente.offre_id === o.id) return (
                  <>
                    <div className="bandeau"><span>Vous avez proposé <b>{euros(Number(attente.prix_propose))}</b>. Le transporteur répond avant {quand(attente.expire_le)}. S&apos;il accepte, la réservation est confirmée à ce prix.</span></div>
                    <RetirerProposition id={attente.id} />
                  </>
                );
                if (attente) return <span className="s">Une proposition de prix attend une réponse sur une autre offre. Retirez-la pour retenir celle-ci.</span>;
                return (
                  <>
                    <RetenirApp offreId={o.id} />
                    {c ? <span className="s">Votre proposition de {euros(Number(c.prix_propose))} n&apos;a pas été acceptée. L&apos;offre reste valable à {euros(prix)}.</span>
                      : prixMinimum(prix) <= prixMaximum(prix) && <ProposerPrix offreId={o.id} prix={prix} min={prixMinimum(prix)} max={prixMaximum(prix)} lettre={LETTRES[i] ?? String(i + 1)} />}
                  </>
                );
              })()}
              <Link href={`/app/demandes/${id}/messages?t=${o.transporteur_id}`} className="lien2">Poser une question</Link>
            </section>
          );
        })}

        {!liste.length && (
          <>
            <Vide titre="En attente d'offres" texte="Votre demande est diffusée aux transporteurs de votre région. Vous recevez un e-mail à chaque offre." />
            <Link href={gerer} className="btn clair">Modifier ou annuler ma demande</Link>
          </>
        )}
        {liste.length > 0 && <p className="s c">Le nom et les coordonnées du transporteur s&apos;affichent après la réservation.</p>}
      </main>
    </>
  );
}
