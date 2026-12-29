"use client";

import { useState } from "react";
import { PERIMETRE_MAX, PERIMETRE_PAS, libellePerimetre } from "@/lib/perimetre";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AddressInput } from "@/components/AddressInput";
import { SupprimerMotif } from "../../supprimer";
import { MOTIFS_RETOUR } from "@/lib/motifs";

// Répondre à une réservation de retour à vide
export function RepondreReservation({ reservationId }: { reservationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function run(action: "valider" | "refuser") {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reservation_id: reservationId, action }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setErreur(j.error ?? "La réponse n'a pas pu être enregistrée.");
    router.refresh();
  }
  return (
    <>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => run("refuser")}>Refuser</button>
        <button type="button" className="btn" disabled={busy} onClick={() => run("valider")}>Accepter</button>
      </div>
    </>
  );
}

// Publier un retour à vide
const VIDE = { depart: "", depart_dept: "", arrivee: "", arrivee_dept: "", date: "", heure: "", places: "", prix: "", perimetre: "0" };
/* eslint-disable @typescript-eslint/no-explicit-any */
const depuis = (r: any) => ({ depart: r.depart_adresse, depart_dept: r.depart_departement ?? "", arrivee: r.arrivee_adresse, arrivee_dept: r.arrivee_departement ?? "", date: r.date_dispo,
  heure: r.heure_apres ? String(r.heure_apres).slice(0, 5) : "", places: String(r.places), prix: String(Number(r.prix_fixe)), perimetre: String(r.perimetre_km ?? 0) });

// Modifier (tant qu'aucun client n'a demandé le trajet) ou supprimer un trajet publié
export function ActionsRetour({ retour, transporteurId, libre, enAttente }: { retour: any; transporteurId: string; libre: boolean; enAttente: boolean }) {
  const [mode, setMode] = useState<"" | "modifier" | "supprimer">("");
  if (mode === "modifier") return (<><PublierRetourApp transporteurId={transporteurId} retour={retour} onFini={() => setMode("")} /><button type="button" className="btn clair" onClick={() => setMode("")}>Ne rien changer</button></>);
  if (mode === "supprimer") return (
    <SupprimerMotif direct onFermer={() => setMode("")} url="/api/retours/gerer" corps={{ action: "supprimer", retour_id: retour.id }} motifs={MOTIFS_RETOUR} bouton="Supprimer"
      aide={enAttente ? "Le trajet sort de la liste et le client en attente est prévenu avec votre motif." : "Le trajet sort de la liste. Pourquoi le supprimez-vous ?"} />
  );
  return (
    <>
      {!libre && <span className="s">Un client a demandé ce trajet : il ne peut plus être modifié.</span>}
      <div className={libre ? "duo" : ""}>
        {libre && <button type="button" className="btn clair" onClick={() => setMode("modifier")}>Modifier</button>}
        <button type="button" className="btn clair rouge" onClick={() => setMode("supprimer")}>Supprimer</button>
      </div>
    </>
  );
}

export function PublierRetourApp({ transporteurId, retour, onFini }: { transporteurId: string; retour?: any; onFini?: () => void }) {
  const router = useRouter();
  const supabase = createClient();
  const [form, setForm] = useState(retour ? depuis(retour) : VIDE);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const set = (k: keyof typeof VIDE, v: string) => { setOk(false); setForm((f) => ({ ...f, [k]: v })); };

  async function publier() {
    setErreur(null);
    if (!form.depart || !form.arrivee || !form.date || !(Number(form.places) > 0) || !(Number(form.prix) > 0)) { setErreur("Indiquez le trajet, la date, les places et le prix."); return; }
    setBusy(true);
    if (retour) {
      const r = await fetch("/api/retours/gerer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "modifier", retour_id: retour.id, ...form, places: Number(form.places), prix: Number(form.prix), perimetre: Number(form.perimetre) }) }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      setBusy(false);
      if (!r?.ok) { setErreur(j.error ?? "Le trajet n'a pas pu être modifié."); return; }
      router.refresh(); onFini?.(); return;
    }
    const { data: cree, error } = await supabase.from("retours_vide").insert({
      transporteur_id: transporteurId, depart_adresse: form.depart, depart_departement: form.depart_dept || "00",
      arrivee_adresse: form.arrivee, arrivee_departement: form.arrivee_dept || "00",
      date_dispo: form.date, heure_apres: form.heure || null, places: Number(form.places), prix_fixe: Number(form.prix), perimetre_km: Number(form.perimetre),
    }).select("id").single();
    setBusy(false);
    if (error) { setErreur(error.message); return; }
    // Prévient les clients dont l'alerte correspond à ce trajet (jamais bloquant)
    if (cree?.id) fetch("/api/retours/publie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ retour_id: cree.id }) }).catch(() => {});
    setForm(VIDE); setOk(true); router.refresh();
  }

  return (
    <>
      <div className="trajet">
        <div className="champ"><small>Départ</small>
          <AddressInput value={form.depart} placeholder="Ville de départ" mode="international" onChange={(v) => setForm((f) => ({ ...f, depart: v, depart_dept: "" }))} onSelect={(s) => setForm((f) => ({ ...f, depart: s.label, depart_dept: s.dept }))} />
        </div>
        <div className="champ"><small>Arrivée</small>
          <AddressInput value={form.arrivee} placeholder="Ville d'arrivée" mode="international" onChange={(v) => setForm((f) => ({ ...f, arrivee: v, arrivee_dept: "" }))} onSelect={(s) => setForm((f) => ({ ...f, arrivee: s.label, arrivee_dept: s.dept }))} />
        </div>
      </div>
      <div className="duo">
        <label className="champ"><small>Date</small><input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></label>
        <label className="champ"><small>Départ après</small><input type="time" value={form.heure} onChange={(e) => set("heure", e.target.value)} /></label>
      </div>
      <div className="duo">
        <label className="champ"><small>Places</small><input type="number" inputMode="numeric" min={1} placeholder="55" value={form.places} onChange={(e) => set("places", e.target.value)} /></label>
        <label className="champ"><small>Prix fixe net, en €</small><input type="number" inputMode="decimal" min={1} placeholder="890" value={form.prix} onChange={(e) => set("prix", e.target.value)} /></label>
      </div>
      <label className="jauge">
        <span className="ligne"><span>Prise en charge ou dépose en chemin</span><b>{libellePerimetre(Number(form.perimetre))}</b></span>
        <input type="range" min={0} max={PERIMETRE_MAX} step={PERIMETRE_PAS} value={form.perimetre} onChange={(e) => set("perimetre", e.target.value)} aria-label="Distance acceptée autour du trajet, en kilomètres" />
        <span className="grad" aria-hidden="true">
          {[0, 10, 20, 30, 40, 50].map((k) => <button key={k} type="button" tabIndex={-1} className={Number(form.perimetre) === k ? "on" : ""} onClick={() => set("perimetre", String(k))}><i />{k === 50 ? "50 km" : k}</button>)}
        </span>
        <small className="s">Le client peut demander un autre lieu dans ce périmètre. Le prix reste le même et vous validez chaque demande.</small>
      </label>
      <p className="s">L&apos;autocar est réservé en entier par un seul groupe, et vous acceptez chaque demande avant confirmation.</p>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {ok && <p className="s" role="status"><b>Trajet publié.</b></p>}
      <button type="button" className="btn" disabled={busy} onClick={publier}>{busy ? "Envoi…" : retour ? "Enregistrer les changements" : "Publier ce trajet"}</button>
    </>
  );
}
