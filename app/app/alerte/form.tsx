"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";
import { EcranOk } from "../ok";

export type AlerteApp = { id: string; depart_ville: string; arrivee_ville: string | null; date_debut: string; date_fin: string; passagers: number };

const jour = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const VIDE = { depart: "", depart_dept: "", arrivee: "", arrivee_dept: "", date_debut: "", date_fin: "", passagers: "" };

// Écran « Nouvelle alerte » (maquette validée, écran 5), puis l'écran de confirmation.
export function FormAlerte({ alertes }: { alertes: AlerteApp[] }) {
  const router = useRouter();
  const [form, setForm] = useState(VIDE);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [cree, setCree] = useState<typeof VIDE | null>(null);
  const set = (k: keyof typeof VIDE, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const passagers = Number(form.passagers) || 0;

  async function creer() {
    setErreur(null);
    if (!form.depart || !form.date_debut || !form.date_fin || !passagers) { setErreur("Indiquez le départ, la période et le nombre de passagers."); return; }
    setBusy(true);
    const r = await fetch("/api/alertes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, passagers }) });
    if (r.status === 401) { router.push("/app/connexion?vue=connexion&next=/app/alerte"); return; }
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
      <>
        <EcranOk titre="Alerte créée" texte="Vous êtes prévenu dès qu'un retour à vide est publié sur ce trajet. Les transporteurs de la zone voient qu'un groupe attend.">
          <section className="bloc fort large">
            <span className="t">{cree.depart} <i>→</i> {cree.arrivee || "toutes destinations"}</span>
            <span className="s">Du {jour(cree.date_debut)} au {jour(cree.date_fin)} · {cree.passagers} passagers</span>
          </section>
        </EcranOk>
        <div className="pied">
          <Link href="/app/retours" className="btn">Voir les trajets du moment</Link>
          <Link href="/app/devis" className="btn clair">Demander un devis à date fixe</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <main className="corps">
        <h1 className="q">Quel trajet vous intéresse ?</h1>
        <div className="trajet">
          <div className="champ"><small>Au départ de</small>
            <AddressInput value={form.depart} onChange={(v) => { set("depart", v); set("depart_dept", ""); }} placeholder="Ville de départ"
              onSelect={(s) => { set("depart", s.city || s.label); set("depart_dept", s.dept); }} />
          </div>
          <div className="champ"><small>Vers (facultatif)</small>
            <AddressInput value={form.arrivee} onChange={(v) => { set("arrivee", v); set("arrivee_dept", ""); }} placeholder="Toutes destinations"
              onSelect={(s) => { set("arrivee", s.city || s.label); set("arrivee_dept", s.dept); }} />
          </div>
        </div>
        <div className="duo">
          <label className="champ"><small>À partir du</small><input type="date" value={form.date_debut} onChange={(e) => set("date_debut", e.target.value)} /></label>
          <label className="champ"><small>Jusqu&apos;au</small><input type="date" value={form.date_fin} min={form.date_debut || undefined} onChange={(e) => set("date_fin", e.target.value)} /></label>
        </div>
        <div className="champ compteur">
          <label><small>Passagers</small><input type="number" inputMode="numeric" min={1} max={500} placeholder="45" value={form.passagers} onChange={(e) => set("passagers", e.target.value)} aria-label="Nombre de passagers" /></label>
          <span className="pm">
            <i role="button" aria-label="Un passager de moins" onClick={() => set("passagers", String(Math.max(1, passagers - 1)))}>−</i>
            <i role="button" aria-label="Un passager de plus" onClick={() => set("passagers", String(Math.min(500, passagers + 1)))}>+</i>
          </span>
        </div>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}

        {alertes.length > 0 && (
          <>
            <p className="lab">Vos alertes en cours</p>
            {alertes.map((a) => (
              <div key={a.id} className="bloc">
                <div className="mes">
                  <span className="g"><span className="t">{a.depart_ville}{a.arrivee_ville ? <> <i>→</i> {a.arrivee_ville}</> : null}</span><span className="s">Du {jour(a.date_debut)} au {jour(a.date_fin)} · {a.passagers} passagers</span></span>
                  <button type="button" className="petit" disabled={busy} onClick={() => supprimer(a.id)}>Supprimer</button>
                </div>
              </div>
            ))}
          </>
        )}
      </main>
      <div className="pied">
        <button type="button" className="btn" disabled={busy} onClick={creer}>{busy ? "Enregistrement…" : "Créer mon alerte"}</button>
        <p className="s c">Gratuit. Vous recevez un e-mail dès qu&apos;un autocar correspond.</p>
      </div>
    </>
  );
}
