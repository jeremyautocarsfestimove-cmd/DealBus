"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";

export type Alerte = {
  id: string;
  depart_ville: string;
  arrivee_ville: string | null;
  date_debut: string;
  date_fin: string;
  passagers: number;
};

const jour = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

// Alerte « retour à vide » : le client indique son trajet et sa période,
// il reçoit un e-mail dès qu'un transporteur publie un autocar qui correspond.
export function AlerteRetour({ connecte, alertes }: { connecte: boolean; alertes: Alerte[] }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [form, setForm] = useState({ depart: "", depart_dept: "", arrivee: "", arrivee_dept: "", date_debut: "", date_fin: "", passagers: "" });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function creer() {
    setErreur(null);
    if (!connecte) { router.push("/login?next=/retours"); return; }
    if (!form.depart || !form.date_debut || !form.date_fin || !form.passagers) {
      setErreur("Indiquez le départ, la période et le nombre de passagers.");
      return;
    }
    setBusy(true);
    const r = await fetch("/api/alertes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, passagers: Number(form.passagers) }),
    });
    if (r.status === 401) { router.push("/login?next=/retours"); return; }
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErreur(d.error ?? "L'alerte n'a pas pu être enregistrée."); return; }
    setForm({ depart: "", depart_dept: "", arrivee: "", arrivee_dept: "", date_debut: "", date_fin: "", passagers: "" });
    setOuvert(false);
    router.refresh();
  }

  async function supprimer(id: string) {
    setBusy(true);
    await fetch(`/api/alertes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="sombre rounded-[22px] p-6 md:p-7 mb-8" aria-labelledby="alerte-titre">
      <h2 id="alerte-titre" className="h-display text-2xl mb-2">Aucun trajet ne vous convient ?</h2>
      <p className="text-blanc-dim text-[15px] mb-5 max-w-xl">
        Indiquez votre trajet et votre période. Vous recevez un e-mail dès qu&apos;un transporteur publie un autocar qui correspond.
      </p>

      {alertes.length > 0 && (
        <ul className="space-y-2 mb-5">
          {alertes.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 bg-asphalte-2 border border-ligne rounded-2xl px-4 py-3">
              <span className="min-w-0">
                <span className="block font-semibold text-[15px] truncate">
                  {a.depart_ville}{a.arrivee_ville ? ` → ${a.arrivee_ville}` : ", toutes destinations"}
                </span>
                <span className="block text-[12.5px] text-blanc-faint">
                  Du {jour(a.date_debut)} au {jour(a.date_fin)} · {a.passagers} passagers
                </span>
              </span>
              <button type="button" disabled={busy} onClick={() => supprimer(a.id)}
                className="flex-none text-[13px] underline text-blanc-dim hover:text-blanc disabled:opacity-50">
                Supprimer
              </button>
            </li>
          ))}
        </ul>
      )}

      {!ouvert ? (
        <button type="button" className="btn-primary rounded-full" onClick={() => setOuvert(true)}>
          {alertes.length ? "Créer une autre alerte" : "Créer une alerte"}
        </button>
      ) : (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Au départ de</label>
              <AddressInput value={form.depart} onChange={(v) => { set("depart", v); set("depart_dept", ""); }} placeholder="Ville de départ"
                onSelect={(s) => { set("depart", s.city || s.label); set("depart_dept", s.dept); }} />
            </div>
            <div>
              <label className="label">Vers (facultatif)</label>
              <AddressInput value={form.arrivee} onChange={(v) => { set("arrivee", v); set("arrivee_dept", ""); }} placeholder="Toutes destinations"
                onSelect={(s) => { set("arrivee", s.city || s.label); set("arrivee_dept", s.dept); }} />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label className="label" htmlFor="alerte-debut">À partir du</label>
              <input id="alerte-debut" className="input" type="date" value={form.date_debut} onChange={(e) => set("date_debut", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="alerte-fin">Jusqu&apos;au</label>
              <input id="alerte-fin" className="input" type="date" value={form.date_fin} min={form.date_debut || undefined} onChange={(e) => set("date_fin", e.target.value)} />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="alerte-passagers">Passagers</label>
              <input id="alerte-passagers" className="input font-mono" type="number" min={1} max={500} placeholder="45"
                value={form.passagers} onChange={(e) => set("passagers", e.target.value)} />
            </div>
          </div>
          {erreur && <p className="text-sm text-[#F0A08C]" role="alert">{erreur}</p>}
          <div className="flex gap-3">
            <button type="button" className="btn-ghost rounded-full" onClick={() => { setOuvert(false); setErreur(null); }}>Annuler</button>
            <button type="button" className="btn-primary rounded-full flex-1 disabled:opacity-50" disabled={busy} onClick={creer}>
              {busy ? "Enregistrement…" : connecte ? "Créer mon alerte" : "Me connecter pour créer l'alerte"}
            </button>
          </div>
          <p className="text-[12.5px] text-blanc-faint">Gratuit. Vous pouvez supprimer l&apos;alerte à tout moment.</p>
        </div>
      )}
    </section>
  );
}
