"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { INCLUS, commissionTaux } from "@/lib/assistant-demande";
import { ENGAGEMENT_OFFRE, CGU_VERSION } from "@/lib/cgu";
import { calculFrais, euros } from "@/lib/frais";
import { TYPES_VEHICULES } from "@/app/pro/pro-actions";
import { EcranOk } from "../../../ok";
import { Liste, Option } from "../../../liste";

const ENGAGEMENT_SANS_COMMISSION = "En envoyant cette offre, je m'engage sur ce prix et sur les conditions d'annulation communes de DealBus. Les frais de service sont payés par le client : aucune commission ne m'est facturée sur cette mission.";
const VALIDITES = [3, 7, 14, 30];
const ACOMPTES = [0, 30, 50];
type Vehicule = { id: string; nom: string; places: number; annee: number | null };

export function FormOffre({ demandeId, fraisClient, fourchette, nuits, flotte, recap, children }: {
  demandeId: string; fraisClient: boolean; fourchette: { min: number; max: number } | null; nuits: boolean;
  flotte: Vehicule[]; recap: { de: string; vers: string; date: string }; children?: React.ReactNode;
}) {
  const supabase = createClient();
  const [prixTxt, setPrixTxt] = useState("");
  const [vehicule, setVehicule] = useState<string>(flotte.length === 1 ? flotte[0].id : "");
  const [type, setType] = useState("");
  const [places, setPlaces] = useState("");
  const [inclus, setInclus] = useState<string[]>(["peages", ...(nuits ? ["hebergement", "repas"] : [])]);
  const [validite, setValidite] = useState(14);
  // Acompte demandé au client à la réservation : aucun, 30 % ou 50 % (CGU, article 13). À choisir pour chaque offre.
  const [acompte, setAcompte] = useState<number | null>(null);
  const [conditions, setConditions] = useState("");
  const [avecConditions, setAvecConditions] = useState(false);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoyee, setEnvoyee] = useState(false);
  const basculer = (n: string) => setOuverte((o) => (o === n ? null : n));

  const prix = Number(prixTxt.replace(",", ".")) || 0;
  const v = flotte.find((x) => x.id === vehicule);
  const autre = !flotte.length || vehicule === "autre";
  const vNom = v ? v.nom : autre && type ? TYPES_VEHICULES[type] : "";
  const vPlaces = v ? v.places : Number(places) || 0;
  const taux = fraisClient ? 0 : commissionTaux(prix);
  const commission = Math.round(prix * taux) / 100;
  const f = calculFrais(prix);

  async function envoyer() {
    setErreur(null);
    if (!(prix > 0)) { setErreur("Indiquez votre prix."); return; }
    if (!vNom || !(vPlaces > 0)) { setErreur("Indiquez le véhicule et son nombre de places."); return; }
    if (acompte === null) { setErreur("Indiquez l'acompte demandé à la réservation : aucun, 30 % ou 50 %."); return; }
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.assign(`/app/connexion?vue=connexion&next=/app/pro/offre/${demandeId}`); return; }
    const { data: creee, error } = await supabase.from("offres").insert({
      demande_id: demandeId, transporteur_id: user.id, prix_ttc: prix,
      engagement_texte: fraisClient ? ENGAGEMENT_SANS_COMMISSION : ENGAGEMENT_OFFRE(taux, commission),
      engagement_cgu_version: CGU_VERSION, engagement_taux: taux, engagement_commission: commission,
      vehicule_type: vNom, vehicule_places: vPlaces, vehicule_annee: v?.annee ?? null,
      conditions: conditions.trim() || null, inclus, validite_jours: validite, acompte,
    }).select("id").single();
    if (error) { setErreur(error.message.includes("duplicate") ? "Vous avez déjà répondu à cette demande." : error.message); setBusy(false); return; }
    if (creee?.id) fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "offre", id: creee.id }) }).catch(() => {});
    setBusy(false); setEnvoyee(true); window.scrollTo(0, 0);
  }

  if (envoyee) {
    const fin = new Date(Date.now() + validite * 86400000).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    return (
      <>
        <EcranOk titre="Offre envoyée" texte={`Vous êtes prévenu dès que le client répond. Il a jusqu'au ${fin} pour choisir.`}>
          <section className="bloc fort large">
            <div className="tete-t"><span className="g"><span className="t">{recap.de} <i>→</i> {recap.vers}</span><span className="s">{recap.date} · {vNom.toLowerCase()}, {vPlaces} places</span></span><span className="px">{prix.toLocaleString("fr-FR")} €</span></div>
          </section>
        </EcranOk>
        <div className="pied">
          <Link href="/app/pro/offres" className="btn">Voir mes offres</Link>
          <Link href="/app/pro" className="btn clair">Revenir aux demandes</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <main className="corps serre">
        {children}
        <label className="saisie petit-s"><small>Votre prix net TTC, tout compris</small>
          <span className="prix-s"><input inputMode="decimal" placeholder="0" aria-label="Votre prix TTC en euros" value={prixTxt} onChange={(e) => setPrixTxt(e.target.value.replace(/[^\d.,]/g, ""))} /><b>€</b></span>
          {fourchette && <span>Estimation vue par le client : {fourchette.min.toLocaleString("fr-FR")} à {fourchette.max.toLocaleString("fr-FR")} €{fraisClient ? ", hors frais" : ""}</span>}
        </label>

        {flotte.length > 0 && (
          <Liste titre="Véhicule" valeur={v ? `${v.nom}, ${v.places} places` : vehicule === "autre" ? "Autre véhicule" : ""} vide="Choisir" ouverte={ouverte === "vehicule"} basculer={() => basculer("vehicule")}>
            {flotte.map((x) => <Option key={x.id} on={vehicule === x.id} choisir={() => { setVehicule(x.id); setOuverte(null); }}>{x.nom}, {x.places} places</Option>)}
            <Option on={vehicule === "autre"} choisir={() => { setVehicule("autre"); setOuverte(null); }}>Autre véhicule</Option>
          </Liste>
        )}
        {autre && (
          <div className="duo large-g">
            <Liste titre="Type de véhicule" valeur={type ? TYPES_VEHICULES[type] : ""} vide="Choisir" ouverte={ouverte === "type"} basculer={() => basculer("type")}>
              {Object.entries(TYPES_VEHICULES).map(([id, nom]) => <Option key={id} on={type === id} choisir={() => { setType(id); setOuverte(null); }}>{nom}</Option>)}
            </Liste>
            <label className="champ"><small>Places</small><input type="number" inputMode="numeric" min={1} placeholder="53" value={places} onChange={(e) => setPlaces(e.target.value)} /></label>
          </div>
        )}
        <Liste titre="Inclus dans votre prix" valeur={inclus.map((id) => INCLUS.find((k) => k.id === id)?.label).filter(Boolean).join(", ")} vide="Rien de particulier" ouverte={ouverte === "inclus"} basculer={() => basculer("inclus")}>
          {INCLUS.map((k) => { const on = inclus.includes(k.id); return <Option key={k.id} on={on} choisir={() => setInclus(on ? inclus.filter((x) => x !== k.id) : [...inclus, k.id])}>{k.label}</Option>; })}
        </Liste>
        <div className="rangee"><span className="lab">Offre valable</span>
          <div className="choix quatre">{VALIDITES.map((n) => <button key={n} type="button" aria-pressed={validite === n} className={validite === n ? "on" : ""} onClick={() => setValidite(n)}>{n} j</button>)}</div>
        </div>
        <div className="rangee"><span className="lab">Acompte à la réservation</span>
          <div className="choix quatre trois">{ACOMPTES.map((n) => <button key={n} type="button" aria-pressed={acompte === n} className={acompte === n ? "on" : ""} onClick={() => setAcompte(n)}>{n ? `${n} %` : "Aucun"}</button>)}</div>
        </div>
        {acompte !== null && <span className="s">{acompte === 0 ? "Le client vous règle tout selon votre contrat, sans acompte." : prix > 0 ? `Le client vous verse ${euros(Math.round(prix * acompte) / 100)} à la réservation, le solde selon votre contrat.` : `Le client vous verse ${acompte} % du prix à la réservation.`}</span>}
        {avecConditions ? (
          <label className="zone"><small>Conditions ou précisions</small>
            <textarea rows={2} autoFocus placeholder="Horaires, point de rendez-vous, solde…" value={conditions} onChange={(e) => setConditions(e.target.value)} />
          </label>
        ) : <button type="button" className="ajout" onClick={() => setAvecConditions(true)}>+ Ajouter des conditions ou des précisions</button>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied">
        {prix > 0 && <div className="est"><span>{fraisClient ? "Vous touchez, sans commission" : `Vous touchez (commission ${taux} %)`}</span><b>{euros(prix - commission)}</b></div>}
        <button type="button" className="btn" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer l'offre"}</button>
        <p className="s c">Votre nom reste masqué jusqu&apos;à la réservation.</p>
      </div>
    </>
  );
}
