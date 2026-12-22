"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { INCLUS, commissionTaux } from "@/lib/assistant-demande";
import { ENGAGEMENT_OFFRE, CGU_VERSION } from "@/lib/cgu";
import { calculFrais, euros } from "@/lib/frais";
import { TYPES_VEHICULES } from "@/app/pro/pro-actions";
import { EcranOk } from "../../../ok";
import { Trajet } from "../../../ui";
import { Liste, Option } from "../../../liste";

const ENGAGEMENT_SANS_COMMISSION = "En envoyant cette offre, je m'engage sur ce prix et sur les conditions d'annulation communes de DealBus. Les frais de service sont payés par le client : aucune commission ne m'est facturée sur cette mission.";
const VALIDITES = [3, 7, 14, 30];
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
  const [conditions, setConditions] = useState("");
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
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.assign(`/app/connexion?vue=connexion&next=/app/pro/offre/${demandeId}`); return; }
    const { data: creee, error } = await supabase.from("offres").insert({
      demande_id: demandeId, transporteur_id: user.id, prix_ttc: prix,
      engagement_texte: fraisClient ? ENGAGEMENT_SANS_COMMISSION : ENGAGEMENT_OFFRE(taux, commission),
      engagement_cgu_version: CGU_VERSION, engagement_taux: taux, engagement_commission: commission,
      vehicule_type: vNom, vehicule_places: vPlaces, vehicule_annee: v?.annee ?? null,
      conditions: conditions.trim() || null, inclus, validite_jours: validite,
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
            <div className="tete-t"><span className="g"><Trajet de={recap.de} vers={recap.vers} /><span className="s">{recap.date} · {vNom.toLowerCase()}, {vPlaces} places</span></span><span className="px">{prix.toLocaleString("fr-FR")} €</span></div>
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
      <main className="corps">
        <label className="saisie"><small>Votre prix net TTC, tout compris</small>
          <span className="prix-s"><input inputMode="decimal" placeholder="0" aria-label="Votre prix TTC en euros" value={prixTxt} onChange={(e) => setPrixTxt(e.target.value.replace(/[^\d.,]/g, ""))} /><b>€</b></span>
          {fourchette && <span>{fraisClient ? "Estimation du transport, hors frais de service :" : "Le client a vu une estimation de"} {fourchette.min.toLocaleString("fr-FR")} à {fourchette.max.toLocaleString("fr-FR")} €</span>}
        </label>

        {flotte.length > 0 && (
          <Liste titre="Véhicule" valeur={v ? `${v.nom}, ${v.places} places` : vehicule === "autre" ? "Autre véhicule" : ""} vide="Choisir" ouverte={ouverte === "vehicule"} basculer={() => basculer("vehicule")}>
            {flotte.map((x) => <Option key={x.id} on={vehicule === x.id} choisir={() => { setVehicule(x.id); setOuverte(null); }}>{x.nom}, {x.places} places</Option>)}
            <Option on={vehicule === "autre"} choisir={() => { setVehicule("autre"); setOuverte(null); }}>Autre véhicule</Option>
          </Liste>
        )}
        {autre && (
          <>
            <Liste titre="Type de véhicule" valeur={type ? TYPES_VEHICULES[type] : ""} vide="Choisir" ouverte={ouverte === "type"} basculer={() => basculer("type")}>
              {Object.entries(TYPES_VEHICULES).map(([id, nom]) => <Option key={id} on={type === id} choisir={() => { setType(id); setOuverte(null); }}>{nom}</Option>)}
            </Liste>
            <label className="champ"><small>Nombre de places</small><input type="number" inputMode="numeric" min={1} placeholder="53" value={places} onChange={(e) => setPlaces(e.target.value)} /></label>
          </>
        )}
        <Liste titre="Inclus dans votre prix" valeur={inclus.map((id) => INCLUS.find((k) => k.id === id)?.label).filter(Boolean).join(", ")} vide="Rien de particulier" ouverte={ouverte === "inclus"} basculer={() => basculer("inclus")}>
          {INCLUS.map((k) => { const on = inclus.includes(k.id); return <Option key={k.id} on={on} choisir={() => setInclus(on ? inclus.filter((x) => x !== k.id) : [...inclus, k.id])}>{k.label}</Option>; })}
        </Liste>
        <Liste titre="Offre valable" valeur={`${validite} jours`} vide="" ouverte={ouverte === "validite"} basculer={() => basculer("validite")}>
          {VALIDITES.map((n) => <Option key={n} on={validite === n} choisir={() => { setValidite(n); setOuverte(null); }}>{n} jours</Option>)}
        </Liste>
        <label className="zone"><small>Conditions ou précisions (facultatif)</small>
          <textarea rows={3} placeholder="Acompte, horaires, point de rendez-vous…" value={conditions} onChange={(e) => setConditions(e.target.value)} />
        </label>

        {prix > 0 && (
          <section className="bloc"><div className="recap">
            {fraisClient ? (
              <>
                <div className="ligne"><span>Vous touchez<small>Aucune commission DealBus</small></span><b>{euros(prix)}</b></div>
                <div className="ligne"><span>Frais de service ajoutés pour le client</span><b>{euros(f.ttc)}</b></div>
                <div className="ligne tot"><span>Prix affiché au client</span><span className="px">{euros(f.total)}</span></div>
              </>
            ) : (
              <>
                <div className="ligne"><span>Votre prix<small>Réglé par le client</small></span><b>{euros(prix)}</b></div>
                <div className="ligne"><span>Commission DealBus si l&apos;offre est retenue<small>{taux} % du prix TTC</small></span><b>{euros(commission)}</b></div>
                <div className="ligne tot"><span>Vous touchez</span><span className="px">{euros(prix - commission)}</span></div>
              </>
            )}
          </div></section>
        )}
        {children}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied">
        <button type="button" className="btn" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer l'offre"}</button>
        <p className="s c">Votre nom reste masqué jusqu&apos;à la réservation du client.</p>
      </div>
    </>
  );
}
