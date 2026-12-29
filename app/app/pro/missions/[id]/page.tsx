import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { initiales } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { ORGANISMES } from "@/lib/assistant-demande";
import { Rang, Trajet, heure, jour } from "../../../ui";
import { TerminerMission } from "./actions";

export const metadata = { title: "Mission", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Mission » du transporteur (maquette validée) : le client, ce que vous touchez, puis les actions.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProMission({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=/app/pro/missions/${id}`);

  const { data } = await supabase.from("missions")
    .select("*, demande:demandes(id, depart_adresse, arrivee_adresse, date_aller, heure_aller, heure_retour, passagers, organisme, precisions), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo, heure_apres, places), client:profiles!missions_client_id_fkey(nom, telephone, email)")
    .eq("id", id).eq("transporteur_id", user.id).maybeSingle();
  if (!data) notFound();
  const m = data as any;

  const date = m.demande?.date_aller ?? m.retour?.date_dispo;
  const hA = m.demande?.heure_aller ?? m.retour?.heure_apres, hR = m.demande?.heure_retour;
  const horaires = hA && hR ? `${heure(String(hA))} à ${heure(String(hR))}` : hA ? heure(String(hA)) : "";
  const { data: lieux } = m.retour_id
    ? await supabase.from("reservations_retour").select("prise_en_charge, depose").eq("retour_id", m.retour_id).eq("client_id", m.client_id).maybeSingle()
    : { data: null };
  const prix = Number(m.prix_final), commission = Number(m.commission_montant ?? 0);
  const organisme = ORGANISMES.find((o) => o.id === m.demande?.organisme)?.label.replace(/^Une? /, "");
  const tel = m.client?.telephone ? String(m.client.telephone).replace(/\s/g, "") : "";
  const annulationEnCours = m.annulation_demandee_at && !m.annulation_decision;

  return (
    <>
      <div className="resume">
        <Trajet de={m.demande?.depart_adresse ?? lieux?.prise_en_charge ?? m.retour?.depart_adresse ?? ""} vers={m.demande?.arrivee_adresse ?? lieux?.depose ?? m.retour?.arrivee_adresse ?? ""} />
        <span className="s">{[date ? jour(String(date)) : "", horaires, `${m.demande?.passagers ?? m.retour?.places} passagers`].filter(Boolean).join(" · ")}</span>
      </div>
      <main className="corps">
        {m.statut !== "a_venir" && <p className="s"><b>{m.statut === "annulee" ? "Mission annulée." : m.statut === "terminee_declaree" ? "Mission terminée." : "Mission en litige."}</b></p>}
        {annulationEnCours && <p className="erreur">Une annulation est demandée. La mission reste prévue tant que DealBus n&apos;a pas statué.</p>}

        <section className="bloc">
          <div className="offre-t">
            <span className="av">{initiales(m.client?.nom ?? "Client")}</span>
            <span className="g"><b>{m.client?.nom ?? "Client"}</b><span className="s">{organisme ?? m.client?.email ?? ""}</span></span>
          </div>
          <div className="duo">
            {tel ? <a href={`tel:${tel}`} className="btn clair">Appeler</a> : <span className="btn clair off">Pas de téléphone</span>}
            {m.client?.email ? <a href={`mailto:${m.client.email}`} className="btn clair">Écrire</a> : <span />}
          </div>
        </section>

        <section className="bloc"><div className="recap">
          <div className="ligne"><span>Votre prix<small>Réglé par le client</small></span><b>{euros(prix)}</b></div>
          <div className="ligne"><span>Commission DealBus{commission > 0 && m.commission_taux ? <small>{m.commission_taux} % du prix</small> : null}</span><b>{euros(commission)}</b></div>
          <div className="ligne tot"><span>Vous touchez</span><span className="px">{euros(prix - commission)}</span></div>
        </div></section>

        {m.demande?.precisions && <section className="bloc"><span className="s" style={{ whiteSpace: "pre-line" }}>« {m.demande.precisions} »</span></section>}

        <div className="groupe">
          {m.demande?.id && <Link href={`/app/pro/offre/${m.demande.id}/detail`} className="rang"><Rang icone="doc" titre="Détail de la demande" /></Link>}
          {m.demande?.id && <Link href={`/app/pro/offre/${m.demande.id}/messages`} className="rang"><Rang icone="envoi" titre="Messages avec le client" /></Link>}
          <a href="mailto:contact@dealbus.fr?subject=Probl%C3%A8me%20sur%20une%20mission" className="rang"><Rang icone="aide" titre="Signaler un problème" detail="Par e-mail" /></a>
          {m.statut === "a_venir" && !annulationEnCours && <Link href={`/app/pro/missions/${id}/annuler`} className="rang"><Rang icone="croix" titre="Annuler la mission" /></Link>}
        </div>
      </main>
      {m.statut === "a_venir" && !annulationEnCours && <div className="pied"><TerminerMission id={id} commission={commission > 0} /></div>}
    </>
  );
}
