"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Fiche = { raison_sociale: string; siren: string; departement_siege: string; nom: string; email: string; telephone: string };

export function FormEntreprise({ id, initial, children }: { id: string; initial: Fiche; children: React.ReactNode }) {
  const router = useRouter();
  const supabase = createClient();
  const [form, setForm] = useState<Fiche>(initial);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const set = (k: keyof Fiche, v: string) => { setOk(false); setForm((f) => ({ ...f, [k]: v })); };

  async function enregistrer() {
    setErreur(null); setOk(false);
    const siren = form.siren.replace(/\s/g, "").slice(0, 9);
    if (!form.raison_sociale.trim()) { setErreur("La raison sociale est obligatoire."); return; }
    if (!/^\d{9}$/.test(siren)) { setErreur("SIREN invalide : 9 chiffres. Un SIRET est ramené à ses 9 premiers chiffres."); return; }
    const dept = form.departement_siege.trim().toUpperCase();
    if (!/^(\d{2,3}|2A|2B)$/.test(dept)) { setErreur("Département invalide (par exemple 76, 2A, 974)."); return; }
    if (!form.nom.trim()) { setErreur("Le nom du contact est obligatoire."); return; }
    const email = form.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setErreur("Adresse e-mail invalide."); return; }

    setBusy(true);
    const { error: e1 } = await supabase.from("transporteurs").update({ raison_sociale: form.raison_sociale.trim(), siren, departement_siege: dept }).eq("id", id);
    const { error: e2 } = e1 ? { error: null } : await supabase.from("profiles").update({ nom: form.nom.trim(), telephone: form.telephone.trim() || null, email }).eq("id", id);
    setBusy(false);
    if (e1 || e2) { setErreur((e1 ?? e2)!.message); return; }
    setOk(true);
    router.refresh();
  }

  return (
    <>
      <main className="corps">
        <h1 className="q">Votre fiche</h1>
        <label className="champ"><small>Raison sociale</small><input autoComplete="organization" value={form.raison_sociale} onChange={(e) => set("raison_sociale", e.target.value)} /></label>
        <div className="duo">
          <label className="champ"><small>SIREN</small><input inputMode="numeric" value={form.siren} onChange={(e) => set("siren", e.target.value)} /></label>
          <label className="champ"><small>Département</small><input autoCapitalize="characters" maxLength={3} placeholder="78" value={form.departement_siege} onChange={(e) => set("departement_siege", e.target.value)} /></label>
        </div>
        <label className="champ"><small>Nom du contact</small><input autoComplete="name" value={form.nom} onChange={(e) => set("nom", e.target.value)} /></label>
        <label className="champ"><small>Contact exploitation</small><input type="email" inputMode="email" autoCapitalize="none" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></label>
        <label className="champ"><small>Téléphone</small><input type="tel" inputMode="tel" autoComplete="tel" value={form.telephone} onChange={(e) => set("telephone", e.target.value)} /></label>
        {children}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {ok && <p className="s" role="status"><b>Fiche enregistrée.</b></p>}
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={enregistrer}>{busy ? "Enregistrement…" : "Enregistrer"}</button></div>
    </>
  );
}
