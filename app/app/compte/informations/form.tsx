"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Nom, téléphone et mot de passe du compte.
export function FormInformations({ id, email, nom: nom0, telephone: tel0 }: { id: string; email: string; nom: string; telephone: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [nom, setNom] = useState(nom0);
  const [tel, setTel] = useState(tel0);
  const [actuel, setActuel] = useState("");
  const [mdp, setMdp] = useState("");
  const [busy, setBusy] = useState<"infos" | "mdp" | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    setErreur(null); setOk(null);
    if (!nom.trim()) { setErreur("Indiquez votre nom."); return; }
    setBusy("infos");
    const { error } = await supabase.from("profiles").update({ nom: nom.trim(), telephone: tel.trim() || null }).eq("id", id);
    setBusy(null);
    if (error) { setErreur(error.message); return; }
    try { const c = JSON.parse(localStorage.getItem("dealbus_nav") ?? "null"); if (c) localStorage.setItem("dealbus_nav", JSON.stringify({ ...c, n: nom.trim() })); } catch { /* stockage indisponible */ }
    setOk("Informations enregistrées."); router.refresh();
  }

  async function changerMdp() {
    setErreur(null); setOk(null);
    if (!actuel) { setErreur("Saisissez votre mot de passe actuel."); return; }
    if (mdp.length < 6) { setErreur("Nouveau mot de passe trop court : 6 caractères au moins."); return; }
    if (mdp === actuel) { setErreur("Le nouveau mot de passe doit être différent de l'ancien."); return; }
    setBusy("mdp");
    try {
      const { error: e1 } = await supabase.auth.signInWithPassword({ email, password: actuel });
      if (e1) { setErreur(e1.message.includes("Invalid") ? "Mot de passe actuel incorrect." : e1.message); return; }
      const { error: e2 } = await supabase.auth.updateUser({ password: mdp });
      if (e2) { setErreur(e2.message); return; }
      setActuel(""); setMdp(""); setOk("Mot de passe modifié.");
    } catch (e) {
      setErreur(`Modification impossible : ${(e as Error).message || "erreur réseau"}. Réessayez.`);
    } finally { setBusy(null); }
  }

  return (
    <main className="corps">
      <h1 className="q">Vos informations</h1>
      <label className="champ"><small>Prénom et nom</small><input autoComplete="name" value={nom} onChange={(e) => setNom(e.target.value)} /></label>
      <label className="champ"><small>Téléphone</small><input type="tel" inputMode="tel" autoComplete="tel" value={tel} onChange={(e) => setTel(e.target.value)} /></label>
      <div className="champ"><small>E-mail de connexion</small><b>{email}</b></div>
      <button type="button" className="btn" disabled={busy !== null} onClick={enregistrer}>{busy === "infos" ? "Enregistrement…" : "Enregistrer"}</button>

      <p className="lab">Changer de mot de passe</p>
      <label className="champ"><small>Mot de passe actuel</small><input type="password" autoComplete="current-password" value={actuel} onChange={(e) => setActuel(e.target.value)} /></label>
      <label className="champ"><small>Nouveau mot de passe</small><input type="password" autoComplete="new-password" placeholder="6 caractères minimum" value={mdp} onChange={(e) => setMdp(e.target.value)} /></label>
      <button type="button" className="btn clair" disabled={busy !== null} onClick={changerMdp}>{busy === "mdp" ? "Modification…" : "Changer mon mot de passe"}</button>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {ok && <p className="s" role="status"><b>{ok}</b></p>}
    </main>
  );
}
