"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";

/* ---------- Publier une mission à confier à un confrère ---------- */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function PublierMission({ mission }: { mission?: any } = {}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const vide = { type: "transfert", depart: "", depart_dept: "", arrivee: "", date: "", heure: "", places: "", nb_vehicules: "1", prix_ht: "", precisions: "" };
  const [form, setForm] = useState(mission ? { type: mission.type as string, depart: mission.depart_adresse as string, depart_dept: (mission.depart_departement ?? "") as string, arrivee: mission.arrivee_adresse as string,
    date: mission.date_mission as string, heure: mission.heure ? String(mission.heure).slice(0, 5) : "", places: String(mission.places), nb_vehicules: String(mission.nb_vehicules ?? 1),
    prix_ht: String(Number(mission.prix_ht)), precisions: (mission.precisions ?? "") as string } : vide);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function publier() {
    setErreur(null);
    if (!form.depart || !form.arrivee || !form.date || !form.places || !form.prix_ht) { setErreur("Trajet, date, places et prix sont requis."); return; }
    setBusy(true);
    const r = await fetch("/api/bourse", {
      method: mission ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, places: Number(form.places), nb_vehicules: Number(form.nb_vehicules) || 1, prix_ht: Number(form.prix_ht), ...(mission ? { id: mission.id, action: "modifier" } : {}) }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "La mission n'a pas pu être publiée."); return; }
    if (!mission) setForm(vide);
    setOuvert(false); router.refresh();
  }

  if (!ouvert) return mission
    ? <button type="button" className="underline underline-offset-4 text-[13px]" onClick={() => setOuvert(true)}>Modifier</button>
    : <button type="button" className="btn-primary mb-6" onClick={() => setOuvert(true)}>Publier une mission</button>;

  const TYPES = [["transfert", "Transfert"], ["journee", "Journée"], ["sejour", "Séjour"]];
  return (
    <div className={mission ? "w-full mt-3 pt-3 border-t border-ligne space-y-4 text-left" : "card mb-6 space-y-4"}>
      <p className="font-semibold text-sm">{mission ? "Modifier la mission" : "Confier une mission à un confrère"}</p>
      <div className="flex gap-2">
        {TYPES.map(([id, label]) => (
          <button key={id} type="button" onClick={() => set("type", id)}
            className={`rounded-full border px-3.5 py-1.5 text-[13px] transition ${form.type === id ? "bg-blanc text-asphalte border-blanc" : "border-ligne-strong text-blanc-dim"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Prise en charge</label>
          <AddressInput value={form.depart} onChange={(v) => { set("depart", v); set("depart_dept", ""); }} mode="international"
            onSelect={(s) => { set("depart", s.label); set("depart_dept", s.dept); }} />
        </div>
        <div>
          <label className="label">Dépose</label>
          <AddressInput value={form.arrivee} onChange={(v) => set("arrivee", v)} mode="international" onSelect={(s) => set("arrivee", s.label)} />
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div><label className="label" htmlFor="mc-date">Date</label><input id="mc-date" className="input" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></div>
        <div><label className="label" htmlFor="mc-heure">Heure</label><input id="mc-heure" className="input" type="time" value={form.heure} onChange={(e) => set("heure", e.target.value)} /></div>
        <div><label className="label" htmlFor="mc-places">Places</label><input id="mc-places" className="input font-mono" type="number" min={1} placeholder="53" value={form.places} onChange={(e) => set("places", e.target.value)} /></div>
        <div><label className="label" htmlFor="mc-nb">Véhicules</label><input id="mc-nb" className="input font-mono" type="number" min={1} value={form.nb_vehicules} onChange={(e) => set("nb_vehicules", e.target.value)} /></div>
        <div className="col-span-2 sm:col-span-1"><label className="label" htmlFor="mc-prix">Prix proposé HT (€)</label><input id="mc-prix" className="input font-mono" type="number" min={1} placeholder="620" value={form.prix_ht} onChange={(e) => set("prix_ht", e.target.value)} /></div>
      </div>
      <div>
        <label className="label" htmlFor="mc-precisions">Précisions pour le confrère</label>
        <textarea id="mc-precisions" className="input min-h-[70px] resize-none" maxLength={1000} placeholder="Nombre de passagers, bagages, contraintes d'horaire…"
          value={form.precisions} onChange={(e) => set("precisions", e.target.value)} />
      </div>
      <p className="text-[12px] text-blanc-faint">Votre nom reste masqué dans la liste. Vos coordonnées sont transmises uniquement au confrère qui reprend la mission. Publier est gratuit : la commission DealBus est réglée par le confrère qui reprend.</p>
      {erreur && <p className="text-[13px] text-[#C2410C]" role="alert">{erreur}</p>}
      <div className="flex gap-3">
        <button type="button" className="btn-ghost" onClick={() => setOuvert(false)}>Annuler</button>
        <button type="button" className="btn-primary flex-1 disabled:opacity-50" disabled={busy} onClick={publier}>{busy ? "Envoi…" : mission ? "Enregistrer" : "Publier aux confrères"}</button>
      </div>
    </div>
  );
}

/* ---------- Reprendre la mission d'un confrère, ou retirer la sienne ---------- */
export function ActionMission({ id, action, commission }: { id: string; action: "reprendre" | "retirer"; commission?: string }) {
  const router = useRouter();
  const [confirme, setConfirme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function run() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/bourse", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "Action impossible."); setConfirme(false); router.refresh(); return; }
    router.refresh();
  }

  if (action === "retirer") {
    return (
      <span>
        <button type="button" className="underline text-[13px] disabled:opacity-50" disabled={busy} onClick={run}>{busy ? "Retrait…" : "Retirer"}</button>
        {erreur && <span className="text-[13px] text-[#C2410C] ml-2" role="alert">{erreur}</span>}
      </span>
    );
  }
  return (
    <div>
      {!confirme ? (
        <button type="button" className="btn-primary" onClick={() => setConfirme(true)}>Reprendre la mission</button>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[13px]">Vous vous engagez à assurer cette mission. Vos coordonnées seront envoyées au confrère. {commission}</span>
          <button type="button" className="btn-primary disabled:opacity-50" disabled={busy} onClick={run}>{busy ? "Reprise…" : "Je confirme"}</button>
          <button type="button" className="btn-ghost" onClick={() => setConfirme(false)}>Annuler</button>
        </div>
      )}
      {erreur && <p className="text-[13px] text-[#C2410C] mt-2" role="alert">{erreur}</p>}
    </div>
  );
}
