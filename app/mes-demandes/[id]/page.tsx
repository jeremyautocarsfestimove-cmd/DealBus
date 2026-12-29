import { INCLUS } from "@/lib/assistant-demande";
import { Nav } from "@/components/Nav";
import Link from "next/link";
import { Car, DateBillet, ETAPES, caveat } from "../Liste";
import "./fiche.css";
import { createClient } from "@/lib/supabase/server";
import type { Demande, Offre, TransporteurAnonyme } from "@/lib/types";
import { RetenirOffre, EnchereCliente, AvisForm } from "./client-actions";
import { ProposerPrixSite, RetirerPropositionSite } from "./contre-offre";
import { enAttente, prixMaximum, prixMinimum } from "@/lib/contre-offre";
import { ItineraireMap } from "@/components/ItineraireMap";
import { Messagerie } from "@/components/Messagerie";
import { GererDemande } from "./gerer-demande";
import { DemanderAnnulation, EtatAnnulation } from "@/components/DemanderAnnulation";

const eur = (n: number) => Number(n).toLocaleString("fr-FR") + " €";

export default async function DemandeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: demande, error: demandeError } = await supabase
    .from("demandes").select("*").eq("id", id).maybeSingle();
  if (!demande) {
    return (
      <>
        <Nav />
        <main className="max-w-2xl mx-auto px-7 py-24 text-center">
          <h1 className="h-display text-3xl mb-4">Demande introuvable.</h1>
          <p className="text-blanc-dim">
            {!user
              ? "Connectez-vous avec le compte qui a créé cette demande pour la consulter."
              : "Cette demande n'existe pas ou n'est pas rattachée à votre compte."}
          </p>
          {demandeError && (
            <p className="font-mono text-xs text-blanc-faint mt-4">({demandeError.message})</p>
          )}
        </main>
      </>
    );
  }
  const d = demande as Demande & { statut: string; client_id: string };

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const { data: mission } = await supabase
    .from("missions")
    .select("*, transporteur:transporteurs(raison_sociale), contact:transporteur_id")
    .eq("demande_id", id)
    .maybeSingle() as { data: any };

  let transporteurProfile: { nom: string | null; telephone: string | null; email: string | null } | null = null;
  if (mission) {
    const { data } = await supabase
      .from("profiles")
      .select("nom, telephone, email")
      .eq("id", mission.transporteur_id)
      .maybeSingle();
    transporteurProfile = data;
  }

  const { data: monAvis } = mission
    ? await supabase.from("avis").select("note").eq("mission_id", mission.id).maybeSingle()
    : { data: null };

  const annulationSignalee =
    !!mission &&
    !!mission.annulation_motif &&
    (mission.statut === "annulee" || mission.statut === "litige");

  const annulationConfirmee = mission?.statut === "annulee";

  // Avancement affiché sur le billet : 0 demande envoyée, 1 offres reçues, 3 transporteur choisi
  const { count: nbOffres } = await supabase.from("offres").select("id", { count: "exact", head: true }).eq("demande_id", id);
  const etape = mission ? 3 : (nbOffres ?? 0) > 0 ? 1 : 0;

  return (
    <>
      <Nav />
      <div className={`mesd mesd-fiche sous-capsule ${caveat.variable}`}>
      <main className="mesd-page">
        <Link href="/mes-demandes" className="mesd-retour">‹ Mes demandes</Link>

        {/* Le billet de la demande : date, trajet, avancement */}
        <section className="mesd-billet mesd-entete">
          <DateBillet date={d.date_aller} />
          <div className="mesd-corps">
            <div className="mesd-trajet">
              <strong>{d.depart_adresse}</strong>
              <i><span style={{ left: `${[8, 38, 68, 88][etape]}%` }}><Car /></span></i>
              <strong>{d.arrivee_adresse}</strong>
            </div>
            <p className="mesd-meta">
              {d.passagers} passager{d.passagers > 1 ? "s" : ""} · {d.type_trajet === "aller_simple" ? "Aller simple" : d.type_trajet === "circuit" ? "Circuit" : "Aller-retour"} · Demande n° {d.numero}
            </p>
            <ol className="mesd-etapes">
              {ETAPES.map((e, i) => (
                <li key={e} className={i < etape || i === 0 ? "fait" : i === etape ? "encours" : ""}><span>{i < etape || i === 0 ? "✓" : i + 1}</span>{e}</li>
              ))}
            </ol>
          </div>
        </section>
        <ItineraireMap
          depart={d.depart_adresse}
          arrivee={d.arrivee_adresse}
          allerRetour={d.type_trajet === "aller_retour"}
        />

        {mission ? (
          <>
            {annulationSignalee ? (
              <div className="mb-6 max-w-2xl rounded-lg border border-[#E8735D]/45 bg-[#E8735D]/10 px-5 py-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8735D]/15 text-lg font-bold text-[#E8735D]">
                    !
                  </span>
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E8735D]">
                      {annulationConfirmee
                        ? "Mission annulée"
                        : "Annulation signalée par le transporteur"}
                    </p>

                    <h1 className="h-display mt-1 text-3xl">
                      {annulationConfirmee
                        ? "Votre réservation a été annulée."
                        : "Le transporteur a demandé l’annulation de votre réservation."}
                    </h1>

                    <p className="mt-2 text-sm text-blanc-dim">
                      {annulationConfirmee
                        ? "Cette annulation a été enregistrée sur votre demande."
                        : "DealBus a été informé et l’annulation est actuellement en cours de traitement par l’administration."}
                    </p>

                    <div className="mt-4 rounded-md border border-[#E8735D]/25 bg-asphalte/40 px-4 py-3">
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-blanc-faint">
                        Motif communiqué par le transporteur
                      </p>
                      <p className="mt-1 text-sm text-blanc">{mission.annulation_motif}</p>
                    </div>

                    {!annulationConfirmee && (
                      <p className="mt-3 font-mono text-[11px] text-[#E8735D]">
                        Statut : en attente de traitement DealBus
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <h1 className="h-display text-4xl mb-3">Transporteur sélectionné.</h1>
            )}

            <div className={`card max-w-xl ${annulationSignalee ? "border-[#E8735D]/35" : "border-vert/30"}`}>
              <p className="font-semibold text-lg mb-1">{mission.transporteur?.raison_sociale}</p>

              <p className="font-mono text-sm text-blanc-dim mb-4">
                Contact : {transporteurProfile?.nom ?? "—"}
                {transporteurProfile?.telephone ? ` · ${transporteurProfile.telephone}` : ""}
                {transporteurProfile?.email ? ` · ${transporteurProfile.email}` : ""}
              </p>

              <p className="font-mono text-3xl font-semibold border-t border-ligne pt-4 mb-1">
                {eur(mission.prix_final)}
                <span className="text-xs text-blanc-faint font-normal ml-1.5">TTC</span>
              </p>

              <p className="font-mono text-xs text-blanc-faint">
                Sélectionné via {mission.source === "enchere" ? "enchère" : "devis"} ·{" "}
                {annulationSignalee
                  ? annulationConfirmee
                    ? "annulée"
                    : "annulation en cours de traitement"
                  : mission.statut === "a_venir"
                    ? "trajet à venir"
                    : mission.statut === "terminee_declaree"
                      ? "trajet effectué"
                      : mission.statut}
              </p>

              {!annulationSignalee && (
                <p className="text-[13px] text-blanc-dim mt-4 bg-vert-dim border border-vert/30 rounded-sm px-4 py-3">
                  Vous payez le transporteur directement. DealBus ne prélève rien côté client.
                </p>
              )}

              {mission.statut === "a_venir" && (
                <div className="mt-4 space-y-3">
                  <EtatAnnulation x={mission} cible="mission" />
                  {!(mission.annulation_demandee_at && !mission.annulation_decision) && (
                    <DemanderAnnulation cible="mission" id={mission.id} role="client" />
                  )}
                </div>
              )}

              {mission.statut === "terminee_declaree" && !monAvis && user && (
                <AvisForm
                  missionId={mission.id}
                  clientId={user.id}
                  transporteurId={mission.transporteur_id}
                />
              )}

              {monAvis && (
                <p className="border-t border-ligne pt-4 mt-5 font-mono text-sm text-blanc-dim">
                  Merci pour votre avis !{" "}
                  <span className="text-ambre">{"★".repeat(monAvis.note)}</span>
                </p>
              )}
            </div>

            {!annulationConfirmee && (
              <div className="max-w-xl mt-5">
                <Messagerie demandeId={id} transporteurId={mission.transporteur_id} role="client"
                  interlocuteur={mission.transporteur?.raison_sociale ?? "Votre transporteur"} anonyme={false} />
              </div>
            )}
          </>
        ) : d.statut !== "ouverte" ? (
          <>
            <h1 className="h-display text-4xl mb-3">Demande close.</h1>
            <p className="text-blanc-dim">
              Cette demande a été {d.statut === "annulee" ? "annulée" : "close sans sélection"}.
            </p>
          </>
        ) : d.mode === "devis" ? (
          <DevisView demandeId={id} demande={d} />
        ) : (
          <>
            <h1 className="h-display text-4xl mb-3">Enchère en direct.</h1>
            <EnchereClienteWrapper demandeId={id} enchereFin={d.enchere_fin} />
          </>
        )}
      </main>
      </div>
    </>
  );
}

async function DevisView({ demandeId, demande }: { demandeId: string; demande: any }) {
  const supabase = await createClient();
  // Deux requêtes séparées : la jointure sur une VUE (transporteurs_anonymes)
  // peut échouer silencieusement après recréation de la vue — plus jamais ça.
  const { data: offres } = await supabase
    .from("offres")
    .select("*")
    .eq("demande_id", demandeId)
    .order("prix_ttc", { ascending: true });

  const ids = (offres ?? []).map((o) => o.transporteur_id);
  const { data: transporteurs } = ids.length
    ? await supabase.from("transporteurs_anonymes").select("*").in("id", ids)
    : { data: [] };
  const parId = new Map((transporteurs ?? []).map((t) => [t.id, t]));

  const list = (offres ?? []).map((o) => ({
    ...o,
    transporteur: parId.get(o.transporteur_id) ?? null,
  })) as (Offre & { transporteur: TransporteurAnonyme | null })[];
  const minPrix = list[0]?.prix_ttc;
  // Propositions de prix du client : une seule en attente par demande, une seule par offre
  const { data: propositions } = await supabase.from("contre_offres").select("id, offre_id, prix_propose, statut, expire_le").eq("demande_id", demandeId).neq("statut", "retiree") as { data: any[] | null };
  const parOffre = new Map((propositions ?? []).map((c) => [c.offre_id, c]));
  const attente = (propositions ?? []).find(enAttente) ?? null;
  const fr = (n: number) => `${Number(n).toLocaleString("fr-FR")} €`;
  const maxNote = Math.max(...list.map((o) => o.transporteur?.note_moyenne ?? 0), 0);

  return (
    <>
      <h1 className="h-display text-4xl mb-3">{list.length ? "Comparez vos offres." : "Votre demande est diffusée."}</h1>
      <p className="text-blanc-dim mb-5 max-w-xl">
        {list.length
          ? "Profils anonymisés, un seul prix chacun : chaque transporteur répond une seule fois. Vous pouvez retenir une offre, ou proposer votre prix jusqu'à 10 % de moins."
          : "Les transporteurs vérifiés de votre zone ont été prévenus. Tant qu'aucune offre n'est reçue, vous pouvez encore modifier votre demande."}
      </p>
      <div className="mb-10 space-y-3">
        <EtatAnnulation x={demande} cible="demande" />
        {!(demande.annulation_demandee_at && !demande.annulation_decision) && (
          list.length === 0
            ? <GererDemande demandeId={demandeId} nbOffres={0} />
            : <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-[11px] text-blanc-faint">Modification impossible : {list.length} offre{list.length > 1 ? "s" : ""} déjà reçue{list.length > 1 ? "s" : ""}.</span>
                <DemanderAnnulation cible="demande" id={demandeId} role="client" label="Demander l'annulation de ma demande" />
              </div>
        )}
      </div>

      <div className="mesd-offres grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((o) => (
          <div key={o.id} className={`card relative ${o.prix_ttc === minPrix ? "mesd-meilleure" : ""}`}>
            {o.prix_ttc === minPrix && (
              <span className="absolute -top-px right-5 bg-ambre text-asphalte font-mono text-[10.5px] uppercase font-semibold px-2.5 py-1 rounded-b-sm">
                Prix le plus bas
              </span>
            )}

            {(o.transporteur?.note_moyenne ?? 0) === maxNote &&
              maxNote > 0 &&
              o.prix_ttc !== minPrix && (
                <span className="absolute -top-px right-5 bg-vert text-asphalte font-mono text-[10.5px] uppercase font-semibold px-2.5 py-1 rounded-b-sm">
                  Mieux noté
                </span>
              )}

            <p className="font-semibold text-sm mb-1">
              Transporteur #{o.transporteur?.numero_anonyme}
              <span className="ml-2 tag bg-vert-dim text-vert">Vérifié</span>
            </p>

            <p className="font-mono text-xs text-blanc-faint mb-4">
              Dépt. {o.transporteur?.departement_siege} · ★{" "}
              {o.transporteur?.note_moyenne ?? "—"}/5
              ({o.transporteur?.nb_avis} avis · {o.transporteur?.nb_missions} missions)
            </p>

            <p className="font-mono text-3xl font-semibold border-t border-ligne pt-4 mb-2">
              {Number(o.prix_ttc).toLocaleString("fr-FR")} €
              <span className="text-xs text-blanc-faint font-normal ml-1.5">TTC</span>
            </p>

            <p className="text-[13px] text-blanc-dim mb-2">
              {o.vehicule_type} · {o.vehicule_places} places
              {o.vehicule_annee ? ` · ${o.vehicule_annee}` : ""}
            </p>
            {(o.inclus?.length || o.validite_jours) && (
              <p className="flex flex-wrap gap-1.5 mb-4">
                {(o.inclus ?? []).map((i: string) => (
                  <span key={i} className="tag bg-vert-dim text-vert">{INCLUS.find((x) => x.id === i)?.label ?? i}</span>
                ))}
                {o.validite_jours && <span className="tag bg-asphalte-3 text-blanc-dim">Valable {o.validite_jours} jours</span>}
              </p>
            )}

            {o.acompte != null && (
              <p className="text-[13px] text-blanc-dim mb-4">
                {Number(o.acompte) === 0
                  ? "Aucun acompte demandé à la réservation."
                  : `Acompte de ${o.acompte} % à la réservation, soit ${(Math.round(Number(o.prix_ttc) * Number(o.acompte)) / 100).toLocaleString("fr-FR")} €, réglé au transporteur.`}
              </p>
            )}

            {(o.conditions || o.transporteur?.cgv) && (
              <details className="mb-5 group">
                <summary className="font-mono text-[11.5px] uppercase tracking-wider text-blanc-faint cursor-pointer hover:text-blanc-dim">
                  Conditions du transporteur ▾
                </summary>
                <div className="mt-2.5 text-[12.5px] text-blanc-dim border border-ligne rounded-sm px-3.5 py-3 whitespace-pre-line">
                  {[o.conditions, o.transporteur?.cgv].filter(Boolean).join("\n\n")}
                </div>
              </details>
            )}

            {(() => {
              const prix = Number(o.prix_ttc);
              const c = parOffre.get(o.id);
              if (attente && attente.offre_id === o.id) return (
                <div className="border border-ambre rounded-sm px-3.5 py-3 text-[13px] text-blanc-dim">
                  Vous avez proposé <strong className="text-blanc">{fr(Number(attente.prix_propose))}</strong>. Le transporteur répond avant le {new Date(attente.expire_le).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}. S&apos;il accepte, la réservation est confirmée à ce prix.
                  <RetirerPropositionSite id={attente.id} />
                </div>
              );
              if (attente) return <p className="text-[13px] text-blanc-dim">Une proposition de prix attend une réponse sur une autre offre. Retirez-la pour retenir celle-ci.</p>;
              return (
                <>
                  <RetenirOffre offreId={o.id} />
                  {c ? <p className="text-[12.5px] text-blanc-dim mt-2.5">Votre proposition de {fr(Number(c.prix_propose))} n&apos;a pas été acceptée. L&apos;offre reste valable à {fr(prix)}.</p>
                    : prixMinimum(prix) <= prixMaximum(prix) && <ProposerPrixSite offreId={o.id} prix={prix} min={prixMinimum(prix)} max={prixMaximum(prix)} />}
                </>
              );
            })()}

            <details className="mt-4 group">
              <summary className="cursor-pointer font-mono text-[11.5px] uppercase tracking-wider text-blanc-faint hover:text-blanc-dim">
                Poser une question au transporteur ▾
              </summary>
              <div className="mt-3">
                <Messagerie demandeId={demandeId} transporteurId={o.transporteur_id} role="client"
                  interlocuteur={`Transporteur #${o.transporteur?.numero_anonyme ?? ""}`} anonyme />
              </div>
            </details>
          </div>
        ))}

        {!list.length && (
          <p className="text-blanc-dim col-span-3">
            Aucune offre reçue pour l&apos;instant. Les transporteurs de votre zone ont été prévenus.
          </p>
        )}
      </div>
    </>
  );
}

async function EnchereClienteWrapper({
  demandeId,
  enchereFin,
}: {
  demandeId: string;
  enchereFin: string | null;
}) {
  const supabase = await createClient();
  const { data: bestBid } = await supabase
    .from("bids")
    .select("prix_ttc")
    .eq("demande_id", demandeId)
    .order("prix_ttc", { ascending: true })
    .limit(1)
    .maybeSingle();

  return (
    <EnchereCliente
      demandeId={demandeId}
      enchereFin={enchereFin}
      initialBest={bestBid ? Number(bestBid.prix_ttc) : null}
    />
  );
}