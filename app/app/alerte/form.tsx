"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";
import { EcranOk } from "../ok";

export type AlerteApp = { id: string; depart_ville: string; arrivee_ville: string | null; date_debut: string; date_fin: string; passagers: number };

const jour = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const VIDE = { depart: "", depart_dept: "", arrivee: "", arrivee_dept: "", date_debut: "", date_fin: "", passagers: "" };

// Formulaire d'alerte au format de l'appli : un champ par ligne, puis l'écran de confirmation.
export function FormAlerte({ alertes }: { alertes: AlerteApp[] }) {
  const router = useRouter();
  const [form, setForm] = useState(VIDE);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [cree, setCree] = useState<typeof VIDE | null>(null);
  const set = (k: keyof typeof VIDE, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function creer() {
    setErreur(null);
    if (!form.depart || !form.date_debut || !form.date_fin || !form.passagers) { setErreur("Indiquez le départ, la période et le nombre de passagers."); return; }
    setBusy(true);
    const r = await fetch("/api/alertes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, passagers: Number(form.passagers) }) });
    if (r.status === 401) { router.push("/login?next=/app/alerte"); return; }
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "L'alerte n'a pas pu être enregistrée."); return; }
    setCree(form);
    setForm(VIDE);
    router.refresh();
  }

  async function supprimer(id: string) {
    setBusy(true);
    await fetch(`/api/alertes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  if (cree) {
    return (
      <EcranOk titre="Alerte créée" texte="Vous êtes prévenu par e-mail dès qu'un transporteur publie un retour à vide sur ce trajet. Les transporteurs de la zone voient qu'un groupe attend.">
        <section className="appli-carte">
          <p className="appli-trajet">{cree.depart}<i>→</i>{cree.arrivee || "toutes destinations"}</p>
          <p className="appli-sous">Du {jour(cree.date_debut)} au {jour(cree.date_fin)} · {cree.passagers} passagers</p>
        </section>
        <Link href="/app/retours" className="appli-btn">Voir les trajets du moment</Link>
        <button type="button" className="appli-lien gris" onClick={() => setCree(null)}>Créer une autre alerte</button>
      </EcranOk>
    );
  }

  return (
    <main className="appli-corps">
      <h1 className="appli-titre">Être prévenu d&apos;un autocar à prix réduit</h1>
      <div className="appli-champ"><span>Au départ de</span>
        <AddressInput value={form.depart} onChange={(v) => { set("depart", v); set("depart_dept", ""); }} placeholder="Ville de départ"
          onSelect={(s) => { set("depart", s.city || s.label); set("depart_dept", s.dept); }} />
      </div>
      <div className="appli-champ"><span>Vers (facultatif)</span>
        <AddressInput value={form.arrivee} onChange={(v) => { set("arrivee", v); set("arrivee_dept", ""); }} placeholder="Toutes destinations"
          onSelect={(s) => { set("arrivee", s.city || s.label); set("arrivee_dept", s.dept); }} />
      </div>
      <div className="appli-duo">
        <label className="appli-champ"><span>À partir du</span><input type="date" value={form.date_debut} onChange={(e) => set("date_debut", e.target.value)} /></label>
        <label className="appli-champ"><span>Jusqu&apos;au</span><input type="date" value={form.date_fin} min={form.date_debut || undefined} onChange={(e) => set("date_fin", e.target.value)} /></label>
      </div>
      <label className="appli-champ"><span>Passagers</span><input type="number" inputMode="numeric" min={1} max={500} placeholder="45" value={form.passagers} onChange={(e) => set("passagers", e.target.value)} /></label>
      {erreur && <p className="appli-erreur" role="alert">{erreur}</p>}
      <button type="button" className="appli-btn" disabled={busy} onClick={creer}>{busy ? "Enregistrement…" : "Créer mon alerte"}</button>
      <p className="appli-sous" style={{ textAlign: "center" }}>Gratuit. Vous recevez un e-mail dès qu&apos;un autocar correspond.</p>

      {alertes.length > 0 && (
        <section className="appli-carte appli-rangs">
          {alertes.map((a) => (
            <div key={a.id} className="appli-rang">
              <span>{a.depart_ville}{a.arrivee_ville ? ` → ${a.arrivee_ville}` : ""}<small style={{ display: "block", textAlign: "left" }}>Du {jour(a.date_debut)} au {jour(a.date_fin)} · {a.passagers} passagers</small></span>
              <button type="button" className="appli-lien gris" disabled={busy} onClick={() => supprimer(a.id)}>Supprimer</button>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
