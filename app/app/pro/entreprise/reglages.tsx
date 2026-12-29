"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AddressInput } from "@/components/AddressInput";
import { lireZones, messageZonesInvalides } from "@/lib/zones";
import { TYPES_VEHICULES } from "@/app/pro/pro-actions";
import { Liste, Option } from "../../liste";

// Réglages du transporteur dans l'appli : zones, véhicules, dépôt et tarifs, CGV, suppression du compte.

export function Zones({ id, zones }: { id: string; zones: string[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [saisie, setSaisie] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function ajouter() {
    setErreur(null);
    const { zones: deps, invalides } = lireZones(saisie);
    if (invalides.length) { setErreur(messageZonesInvalides(invalides)); return; }
    if (!deps.length) return;
    const nouveaux = deps.filter((d) => !zones.includes(d));
    if (!nouveaux.length) { setSaisie(""); return; }
    setBusy(true);
    const { error } = await supabase.from("transporteur_zones").insert(nouveaux.map((departement) => ({ transporteur_id: id, departement })));
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    setSaisie(""); router.refresh();
  }
  async function retirer(d: string) {
    setErreur(null);
    if (zones.length === 1) { setErreur("Gardez au moins une zone : sans zone, vous ne recevez plus aucune demande."); return; }
    await supabase.from("transporteur_zones").delete().eq("transporteur_id", id).eq("departement", d);
    router.refresh();
  }
  return (
    <main className="corps">
      <h1 className="q">Vos zones</h1>
      <p className="s">Les départements où vous prenez des groupes en charge. Vous ne recevez que les demandes qui en partent.</p>
      <div className="pastilles">
        {zones.map((d) => <span key={d}>{d}<button type="button" aria-label={`Retirer le ${d}`} onClick={() => retirer(d)}>✕</button></span>)}
        {!zones.length && <p className="s">Aucune zone.</p>}
      </div>
      <label className="champ"><small>Ajouter des départements</small>
        <input autoCapitalize="characters" placeholder="76, 27, 14" value={saisie} onChange={(e) => setSaisie(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ajouter()} />
      </label>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button type="button" className="btn" disabled={busy || !saisie.trim()} onClick={ajouter}>{busy ? "Ajout…" : "Ajouter"}</button>
    </main>
  );
}

type Vehicule = { id: string; type: string; marque_modele: string | null; places: number; annee: number | null };
export function Vehicules({ id, vehicules }: { id: string; vehicules: Vehicule[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [form, setForm] = useState({ type: "", marque_modele: "", places: "", annee: "" });
  const [ouverte, setOuverte] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function ajouter() {
    setErreur(null);
    if (!form.type || !(Number(form.places) > 0)) { setErreur("Indiquez le type et le nombre de places."); return; }
    setBusy(true);
    const { error } = await supabase.from("vehicules").insert({ transporteur_id: id, type: form.type, marque_modele: form.marque_modele.trim() || null, places: Number(form.places), annee: form.annee ? Number(form.annee) : null });
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    setForm({ type: "", marque_modele: "", places: "", annee: "" }); router.refresh();
  }
  async function supprimer(v: string) { await supabase.from("vehicules").delete().eq("id", v); router.refresh(); }

  return (
    <main className="corps">
      <h1 className="q">Vos véhicules</h1>
      <p className="s">Saisis une fois, ils se choisissent en un geste dans vos offres.</p>
      {vehicules.length > 0 && (
        <div className="groupe">
          {vehicules.map((v) => (
            <div key={v.id} className="rang sans-ic"><b>{TYPES_VEHICULES[v.type] ?? v.type}<small>{[v.marque_modele, `${v.places} places`, v.annee].filter(Boolean).join(" · ")}</small></b>
              <button type="button" className="retirer" aria-label="Retirer ce véhicule" onClick={() => supprimer(v.id)}>Retirer</button></div>
          ))}
        </div>
      )}
      <p className="lab">Ajouter un véhicule</p>
      <Liste titre="Type" valeur={form.type ? TYPES_VEHICULES[form.type] : ""} vide="Choisir" ouverte={ouverte} basculer={() => setOuverte(!ouverte)}>
        {Object.entries(TYPES_VEHICULES).map(([k, nom]) => <Option key={k} on={form.type === k} choisir={() => { set("type", k); setOuverte(false); }}>{nom}</Option>)}
      </Liste>
      <label className="champ"><small>Marque et modèle (facultatif)</small><input placeholder="Setra S 515 HD" value={form.marque_modele} onChange={(e) => set("marque_modele", e.target.value)} /></label>
      <div className="duo">
        <label className="champ"><small>Places</small><input type="number" inputMode="numeric" min={1} placeholder="53" value={form.places} onChange={(e) => set("places", e.target.value)} /></label>
        <label className="champ"><small>Année (facultatif)</small><input type="number" inputMode="numeric" placeholder="2022" value={form.annee} onChange={(e) => set("annee", e.target.value)} /></label>
      </div>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button type="button" className="btn" disabled={busy} onClick={ajouter}>{busy ? "Ajout…" : "Ajouter ce véhicule"}</button>
    </main>
  );
}

type Tarifs = { depot_adresse: string; cout_km: string; cout_heure: string; cout_nuit: string; cout_immobilisation: string; marge_pct: string };
export function Depot({ id, initial }: { id: string; initial: Tarifs }) {
  const router = useRouter();
  const supabase = createClient();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const set = (k: keyof Tarifs, v: string) => { setOk(false); setForm((f) => ({ ...f, [k]: v })); };
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

  async function enregistrer() {
    setErreur(null); setOk(false);
    const valeurs = { cout_km: num(form.cout_km), cout_heure: num(form.cout_heure), cout_nuit: num(form.cout_nuit), cout_immobilisation: num(form.cout_immobilisation), marge_pct: num(form.marge_pct) };
    if (Object.values(valeurs).some((v) => v !== null && (Number.isNaN(v) || v < 0))) { setErreur("Un des montants n'est pas valide."); return; }
    setBusy(true);
    const { error } = await supabase.from("transporteurs").update({ depot_adresse: form.depot_adresse.trim() || null, ...valeurs }).eq("id", id);
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    setOk(true); router.refresh();
  }
  const Champ = (k: keyof Tarifs, titre: string, exemple: string) => (
    <label className="champ"><small>{titre}</small><input inputMode="decimal" placeholder={exemple} value={form[k]} onChange={(e) => set(k, e.target.value)} /></label>
  );
  return (
    <>
      <main className="corps">
        <h1 className="q">Votre dépôt et vos tarifs</h1>
        <p className="s">Le dépôt sert à compter les kilomètres d&apos;approche. Vos tarifs restent privés.</p>
        <div className="champ"><small>Adresse du dépôt</small>
          <AddressInput value={form.depot_adresse} placeholder="Adresse du dépôt" onChange={(v) => set("depot_adresse", v)} onSelect={(s) => set("depot_adresse", s.label)} />
        </div>
        <div className="duo">{Champ("cout_km", "Coût au km, en €", "1,15")}{Champ("cout_heure", "Coût à l'heure, en €", "35")}</div>
        <div className="duo">{Champ("cout_nuit", "Nuit conducteur, en €", "150")}{Champ("cout_immobilisation", "Immobilisation par jour, en €", "120")}</div>
        {Champ("marge_pct", "Marge visée, en %", "18")}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {ok && <p className="s" role="status"><b>Réglages enregistrés.</b></p>}
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={enregistrer}>{busy ? "Enregistrement…" : "Enregistrer"}</button></div>
    </>
  );
}

// Baisse de prix acceptée d'office quand un client propose son prix : aucune, 5 % ou 10 %.
export function ContreOffreReglage({ id, initial }: { id: string; initial: number }) {
  const router = useRouter();
  const supabase = createClient();
  const [auto, setAuto] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function enregistrer() {
    setBusy(true); setErreur(null);
    const { error } = await supabase.from("transporteur_reglages").upsert({ transporteur_id: id, contre_offre_auto: auto, updated_at: new Date().toISOString() }, { onConflict: "transporteur_id" });
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    setOk(true); router.refresh();
  }
  return (
    <>
      <main className="corps">
        <h1 className="q">Prix proposé par le client</h1>
        <p className="s">Sur chacune de vos offres, le client peut proposer son prix, jusqu&apos;à 10 % de moins. Sa proposition l&apos;engage : si elle est acceptée, la réservation est conclue à ce prix.</p>
        <p className="lab">Baisse acceptée d&apos;office</p>
        <div className="choix">{[0, 5, 10].map((n) => <button key={n} type="button" aria-pressed={auto === n} className={auto === n ? "on" : ""} onClick={() => { setOk(false); setAuto(n); }}>{n ? `${n} %` : "Aucune"}</button>)}</div>
        <p className="s">{auto === 0
          ? "Vous répondez à chaque proposition. Vous avez 48 heures pour accepter ou refuser ; sans réponse, la proposition tombe et votre offre reste à son prix."
          : `Une proposition jusqu'à ${auto} % sous votre prix est acceptée aussitôt, sans attendre votre réponse : la réservation est conclue. ${auto === 5 ? "Entre 5 et 10 %, vous gardez 48 heures pour répondre." : "Vous n'avez plus rien à valider."}`}</p>
        <p className="s">La commission garde le taux de votre offre et se calcule sur le prix accepté. Le client ne voit pas ce réglage.</p>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {ok && <p className="s" role="status"><b>Réglage enregistré.</b></p>}
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={enregistrer}>{busy ? "Enregistrement…" : "Enregistrer"}</button></div>
    </>
  );
}

export function Cgv({ id, initial }: { id: string; initial: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [cgv, setCgv] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function enregistrer() {
    setBusy(true); setErreur(null);
    const { error } = await supabase.from("transporteurs").update({ cgv: cgv.trim() || null }).eq("id", id);
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    setOk(true); router.refresh();
  }
  return (
    <>
      <main className="corps">
        <h1 className="q">Vos conditions de vente</h1>
        <p className="s">Affichées aux clients sur chacune de vos offres : acompte, annulation, ce qui est inclus. L&apos;essentiel en quelques lignes.</p>
        <label className="zone"><small>Vos conditions</small>
          <textarea rows={9} placeholder={"Acompte de 30 % à la réservation\nPéages et parking inclus\nRepas du conducteur non inclus"} value={cgv} onChange={(e) => { setOk(false); setCgv(e.target.value); }} />
        </label>
        <p className="s">N&apos;y mettez ni nom de société ni coordonnées : ces conditions sont visibles avant la réservation, quand votre nom est encore masqué.</p>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {ok && <p className="s" role="status"><b>Conditions enregistrées.</b></p>}
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={enregistrer}>{busy ? "Enregistrement…" : "Enregistrer"}</button></div>
    </>
  );
}

export function SuppressionPro({ id, demandee }: { id: string; demandee: string | null }) {
  const router = useRouter();
  const supabase = createClient();
  const [confirme, setConfirme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function maj(valeur: string | null) {
    setBusy(true); setErreur(null);
    const { error } = await supabase.from("transporteurs").update({ suppression_demandee_at: valeur }).eq("id", id);
    setBusy(false); setConfirme(false);
    if (error) { setErreur(error.message); return; }
    if (valeur) fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "suppression_transporteur", id }) }).catch(() => {});
    router.refresh();
  }
  return (
    <main className="corps">
      <h1 className="q">Supprimer mon compte</h1>
      {demandee ? (
        <>
          <p className="s">Votre demande du {new Date(demandee).toLocaleDateString("fr-FR")} est en cours de traitement par notre équipe.</p>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <button type="button" className="btn clair" disabled={busy} onClick={() => maj(null)}>Annuler ma demande de suppression</button>
        </>
      ) : (
        <>
          <p className="s">Votre compte, vos coordonnées et vos justificatifs sont supprimés. L&apos;historique des missions facturées est conservé pour la comptabilité. La suppression est traitée par notre équipe.</p>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          {!confirme
            ? <button type="button" className="btn danger" onClick={() => setConfirme(true)}>Demander la suppression</button>
            : <div className="duo"><button type="button" className="btn clair" disabled={busy} onClick={() => setConfirme(false)}>Garder mon compte</button><button type="button" className="btn danger" disabled={busy} onClick={() => maj(new Date().toISOString())}>{busy ? "Envoi…" : "Je confirme"}</button></div>}
        </>
      )}
    </main>
  );
}
