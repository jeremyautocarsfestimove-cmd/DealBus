"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Ic } from "./ok";

// Bouton d'action de l'administration : appelle une route, avec une confirmation en deux temps si demandé.
export function Action({ url, corps, libelle, classe = "btn", confirmer, apres }: { url: string; corps: object; libelle: string; classe?: string; confirmer?: string; apres?: string }) {
  const router = useRouter();
  const [demande, setDemande] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function run() {
    setBusy(true); setErreur(null);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const j = await res.json().catch(() => ({}));
    setBusy(false); setDemande(false);
    if (!res.ok) { setErreur(j.error ?? "L'action n'a pas abouti."); return; }
    // Facturation : la route répond 200 même si certaines factures ont échoué
    if (j.erreurs?.length) { setErreur(j.erreurs.map((x: { mission: string; erreur: string }) => `${x.mission} : ${x.erreur}`).join(" · ")); router.refresh(); return; }
    setFait(true);
    if (apres) router.push(apres);
    router.refresh();
  }

  if (demande) {
    return (
      <div className="confirme">
        <p className="s">{confirmer}</p>
        <div className="duo">
          <button type="button" className="btn clair" disabled={busy} onClick={() => setDemande(false)}>Annuler</button>
          <button type="button" className="btn" disabled={busy} onClick={run}>{busy ? "En cours…" : "Je confirme"}</button>
        </div>
      </div>
    );
  }
  return (
    <>
      <button type="button" className={classe} disabled={busy} onClick={() => (confirmer ? setDemande(true) : run())}>{busy ? "En cours…" : fait && !apres ? `${libelle} : fait` : libelle}</button>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </>
  );
}

// Interrupteur « Site ouvert au public » (mode travaux)
export function SiteOuvert({ ouvert, message, retour }: { ouvert: boolean; message: string; retour: string }) {
  const router = useRouter();
  const [etat, setEtat] = useState(ouvert);
  const [demande, setDemande] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function basculer() {
    setBusy(true); setErreur(null);
    const res = await fetch("/api/admin/maintenance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actif: etat, message, retour }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false); setDemande(false);
    if (!res.ok) { setErreur(j.error ?? "Le réglage n'a pas pu être changé."); return; }
    setEtat(!etat); router.refresh();
  }
  return (
    <>
      <button type="button" className="rang" role="switch" aria-checked={etat} disabled={busy} onClick={() => setDemande(true)}>
        <span className="ic"><Ic n="cadenas" /></span><b>Site ouvert au public</b><span className={`inter${etat ? "" : " off"}`} />
      </button>
      {demande && (
        <div className="confirme">
          <p className="s">{etat ? "Fermer le site au public ? Les visiteurs verront la page « site en travaux »." : "Rouvrir le site au public ?"}</p>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <div className="duo">
            <button type="button" className="btn clair" disabled={busy} onClick={() => setDemande(false)}>Annuler</button>
            <button type="button" className="btn" disabled={busy} onClick={basculer}>{busy ? "En cours…" : "Je confirme"}</button>
          </div>
        </div>
      )}
    </>
  );
}

export function Deconnexion() {
  async function sortir() {
    const supabase = createClient();
    await supabase.auth.signOut();
    try { localStorage.removeItem("dealbus_nav"); } catch { /* stockage indisponible */ }
    window.location.assign("/login");
  }
  return <button type="button" className="btn clair" onClick={sortir}>Se déconnecter</button>;
}
