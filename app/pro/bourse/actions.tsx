"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";

async function versStripe(chemin: string, setErreur: (e: string | null) => void, setBusy: (b: boolean) => void) {
  setBusy(true); setErreur(null);
  const r = await fetch(chemin, { method: "POST" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) { setErreur(d.error ?? "Indisponible pour le moment."); setBusy(false); return; }
  window.location.href = d.url;
}

/* ---------- S'abonner à la bourse ---------- */
export function AbonnerBourse() {
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Dans la coque iPhone, l'abonnement se prend sur le site (règle de paiement de l'App Store)
  const [coqueIos, setCoqueIos] = useState(false);
  useEffect(() => { setCoqueIos(/DealBusApp/i.test(navigator.userAgent) && /iPhone|iPad|iPod/i.test(navigator.userAgent)); }, []);
  if (coqueIos) return <p className="text-[14px]">L&apos;abonnement se souscrit depuis le site dealbus.fr, dans votre espace transporteur.</p>;
  return (
    <div>
      <button type="button" className="btn-primary disabled:opacity-50" disabled={busy} onClick={() => versStripe("/api/paiement/abonnement", setErreur, setBusy)}>
        {busy ? "Ouverture du paiement…" : "M'abonner pour 9,99 € HT par mois"}
      </button>
      {erreur && <p className="text-[13px] text-[#C2410C] mt-2" role="alert">{erreur}</p>}
    </div>
  );
}

/* ---------- Gérer son abonnement (moyen de paiement, factures, résiliation) ---------- */
export function GererAbonnement() {
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <span>
      <button type="button" className="underline text-[13px] disabled:opacity-50" disabled={busy} onClick={() => versStripe("/api/paiement/portail", setErreur, setBusy)}>
        Gérer mon abonnement
      </button>
      {erreur && <span className="text-[13px] text-[#C2410C] ml-2" role="alert">{erreur}</span>}
    </span>
  );
}

/* ---------- Publier une mission à confier à un confrère ---------- */
export function PublierMission() {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const vide = { type: "transfert", depart: "", depart_dept: "", arrivee: "", date: "", heure: "", places: "", nb_vehicules: "1", prix_ht: "", precisions: "" };
  const [form, setForm] = useState(vide);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function publier() {
    setErreur(null);
    if (!form.depart || !form.arrivee || !form.date || !form.places || !form.prix_ht) { setErreur("Trajet, date, places et prix sont requis."); return; }
    setBusy(true);
    const r = await fetch("/api/bourse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, places: Number(form.places), nb_vehicules: Number(form.nb_vehicules) || 1, prix_ht: Number(form.prix_ht) }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "La mission n'a pas pu être publiée."); return; }
    setForm(vide); setOuvert(false); router.refresh();
  }

  if (!ouvert) return <button type="button" className="btn-primary mb-6" onClick={() => setOuvert(true)}>Publier une mission</button>;

  const TYPES = [["transfert", "Transfert"], ["journee", "Journée"], ["sejour", "Séjour"]];
  return (
    <div className="card mb-6 space-y-4">
      <p className="font-semibold text-sm">Confier une mission à un confrère</p>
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
      <p className="text-[12px] text-blanc-faint">Votre nom reste masqué dans la liste. Vos coordonnées sont transmises uniquement au confrère qui reprend la mission.</p>
      {erreur && <p className="text-[13px] text-[#C2410C]" role="alert">{erreur}</p>}
      <div className="flex gap-3">
        <button type="button" className="btn-ghost" onClick={() => setOuvert(false)}>Annuler</button>
        <button type="button" className="btn-primary flex-1 disabled:opacity-50" disabled={busy} onClick={publier}>{busy ? "Publication…" : "Publier aux confrères"}</button>
      </div>
    </div>
  );
}

/* ---------- Reprendre la mission d'un confrère, ou retirer la sienne ---------- */
export function ActionMission({ id, action }: { id: string; action: "reprendre" | "retirer" }) {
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
          <span className="text-[13px]">Vous vous engagez à assurer cette mission. Vos coordonnées seront envoyées au confrère.</span>
          <button type="button" className="btn-primary disabled:opacity-50" disabled={busy} onClick={run}>{busy ? "Reprise…" : "Je confirme"}</button>
          <button type="button" className="btn-ghost" onClick={() => setConfirme(false)}>Annuler</button>
        </div>
      )}
      {erreur && <p className="text-[13px] text-[#C2410C] mt-2" role="alert">{erreur}</p>}
    </div>
  );
}
