"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AddressInput } from "@/components/AddressInput";
import { SupprimerMotif } from "../../supprimer";
import { MOTIFS_BOURSE } from "@/lib/motifs";

// Reprendre la mission d'un confrère, en deux temps
export function Reprendre({ id, commission }: { id: string; commission?: string }) {
  const router = useRouter();
  const [confirme, setConfirme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function run() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/bourse", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "reprendre" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(false); setConfirme(false); setErreur(d.error ?? "Cette mission n'est plus disponible."); router.refresh(); return; }
    router.push(`/app/pro/bourse?reprise=${id}`);
  }
  if (!confirme) return (<>{erreur && <p className="erreur" role="alert">{erreur}</p>}<button type="button" className="btn" onClick={() => setConfirme(true)}>Reprendre</button></>);
  return (
    <>
      <p className="s">Vous vous engagez à assurer cette mission. Vos coordonnées sont envoyées au confrère. {commission}</p>
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => setConfirme(false)}>Annuler</button>
        <button type="button" className="btn" disabled={busy} onClick={run}>{busy ? "Reprise…" : "Je confirme"}</button>
      </div>
    </>
  );
}

export function Retirer({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function run() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/bourse", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "retirer" }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setErreur(d.error ?? "Retrait impossible.");
    router.refresh();
  }
  return (<>{erreur && <p className="erreur" role="alert">{erreur}</p>}<button type="button" className="petit" disabled={busy} onClick={run}>{busy ? "Retrait…" : "Retirer cette mission"}</button></>);
}

// Modifier (tant qu'aucun confrère n'a repris la mission) ou supprimer sa mission
export function ActionsMission({ id, reprise }: { id: string; reprise: boolean }) {
  const [supprimer, setSupprimer] = useState(false);
  if (supprimer) return (
    <SupprimerMotif direct onFermer={() => setSupprimer(false)} url="/api/bourse" methode="PATCH" corps={{ id, action: "supprimer" }} motifs={MOTIFS_BOURSE} bouton="Supprimer"
      aide={reprise ? "Un confrère a repris cette mission : il est prévenu avec votre motif." : "La mission sort de la bourse. Pourquoi la supprimez-vous ?"} />
  );
  return (
    <div className={reprise ? "" : "duo"}>
      {!reprise && <Link href={`/app/pro/bourse/publier?modifier=${id}`} className="btn clair">Modifier</Link>}
      <button type="button" className="btn clair rouge" onClick={() => setSupprimer(true)}>Supprimer</button>
    </div>
  );
}

// Confier une mission à un confrère
const VIDE = { type: "transfert", depart: "", depart_dept: "", arrivee: "", date: "", heure: "", places: "", nb_vehicules: "1", prix_ht: "", precisions: "" };
/* eslint-disable @typescript-eslint/no-explicit-any */
export function FormPublier({ mission }: { mission?: any }) {
  const router = useRouter();
  const [form, setForm] = useState(mission ? { type: mission.type as string, depart: mission.depart_adresse as string, depart_dept: (mission.depart_departement ?? "") as string, arrivee: mission.arrivee_adresse as string,
    date: mission.date_mission as string, heure: mission.heure ? String(mission.heure).slice(0, 5) : "", places: String(mission.places), nb_vehicules: String(mission.nb_vehicules ?? 1),
    prix_ht: String(Number(mission.prix_ht)), precisions: (mission.precisions ?? "") as string } : VIDE);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const set = (k: keyof typeof VIDE, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function publier() {
    setErreur(null);
    if (!form.depart || !form.arrivee || !form.date || !form.places || !form.prix_ht) { setErreur("Indiquez le trajet, la date, les places et le prix."); return; }
    setBusy(true);
    const r = await fetch("/api/bourse", { method: mission ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, places: Number(form.places), nb_vehicules: Number(form.nb_vehicules) || 1, prix_ht: Number(form.prix_ht), ...(mission ? { id: mission.id, action: "modifier" } : {}) }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(false); setErreur(d.error ?? "La mission n'a pas pu être enregistrée."); return; }
    router.push("/app/pro/bourse?vue=miennes");
    router.refresh();
  }

  return (
    <>
      <main className="corps">
        <h1 className="q">{mission ? "Modifier la mission" : "Quelle mission confiez-vous ?"}</h1>
        <div className="choix">
          {[["transfert", "Transfert"], ["journee", "Journée"], ["sejour", "Séjour"]].map(([id, nom]) => <button key={id} type="button" aria-pressed={form.type === id} className={form.type === id ? "on" : ""} onClick={() => set("type", id)}>{nom}</button>)}
        </div>
        <div className="trajet">
          <div className="champ"><small>Prise en charge</small>
            <AddressInput value={form.depart} placeholder="Adresse ou lieu" mode="international" onChange={(v) => setForm((f) => ({ ...f, depart: v, depart_dept: "" }))} onSelect={(s) => setForm((f) => ({ ...f, depart: s.label, depart_dept: s.dept }))} />
          </div>
          <div className="champ"><small>Dépose</small>
            <AddressInput value={form.arrivee} placeholder="Adresse ou lieu" mode="international" onChange={(v) => set("arrivee", v)} onSelect={(s) => set("arrivee", s.label)} />
          </div>
        </div>
        <div className="duo">
          <label className="champ"><small>Date</small><input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></label>
          <label className="champ"><small>Heure</small><input type="time" value={form.heure} onChange={(e) => set("heure", e.target.value)} /></label>
        </div>
        <div className="duo">
          <label className="champ"><small>Places demandées</small><input type="number" inputMode="numeric" min={1} placeholder="53" value={form.places} onChange={(e) => set("places", e.target.value)} /></label>
          <label className="champ"><small>Véhicules</small><input type="number" inputMode="numeric" min={1} value={form.nb_vehicules} onChange={(e) => set("nb_vehicules", e.target.value)} /></label>
        </div>
        <label className="champ"><small>Prix proposé HT, en euros</small><input type="number" inputMode="decimal" min={1} placeholder="620" value={form.prix_ht} onChange={(e) => set("prix_ht", e.target.value)} /></label>
        <label className="zone"><small>Précisions pour le confrère</small>
          <textarea rows={3} maxLength={1000} placeholder="Nombre de passagers, bagages, contraintes d'horaire…" value={form.precisions} onChange={(e) => set("precisions", e.target.value)} />
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied">
        <button type="button" className="btn" disabled={busy} onClick={publier}>{busy ? "Envoi…" : mission ? "Enregistrer les changements" : "Publier aux confrères"}</button>
        <p className="s c">Vos coordonnées sont transmises au confrère qui reprend la mission.</p>
      </div>
    </>
  );
}
