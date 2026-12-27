"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Confirmation de suppression du compte client : une case à cocher, puis le bouton.
export function SupprimerCompte() {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<{ texte: string; lien?: string } | null>(null);

  async function supprimer() {
    setBusy(true); setErreur(null);
    const r = await fetch("/api/compte/supprimer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmation: "SUPPRIMER" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(false); setErreur({ texte: d.error ?? "La suppression n'a pas abouti.", lien: d.lien }); return; }
    try { await createClient().auth.signOut(); } catch { /* le compte n'existe plus */ }
    try { localStorage.removeItem("dealbus_nav"); localStorage.removeItem("dealbus_verrou"); localStorage.removeItem("dealbus_bio"); } catch { /* stockage indisponible */ }
    // Le compte n'existe plus : on efface aussi les identifiants gardés pour Face ID
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    try { await (window as any).Capacitor?.Plugins?.NativeBiometric?.deleteCredentials({ server: "fr.dealbus.app" }); } catch { /* rien à effacer */ }
    window.location.replace("/app");
  }

  return (
    <>
      <main className="corps">
        <h1 className="q">Supprimer mon compte</h1>
        <p className="s">Cette action est définitive et prend effet tout de suite.</p>
        <section className="bloc">
          <div className="recap">
            <div className="ligne"><span>Votre nom, e-mail et téléphone<small>Supprimés</small></span></div>
            <div className="ligne"><span>Vos demandes en cours et vos alertes<small>Annulées et retirées</small></span></div>
            <div className="ligne"><span>Vos réservations passées<small>Conservées sans votre nom, pour la comptabilité</small></span></div>
          </div>
        </section>
        <label className="coche"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Je comprends que mon compte et mes données seront supprimés et que je ne pourrai pas les récupérer.</span></label>
        {erreur && <p className="erreur" role="alert">{erreur.texte}{erreur.lien ? <> <Link href={erreur.lien} style={{ textDecoration: "underline" }}>Ouvrir</Link></> : null}</p>}
      </main>
      <div className="pied">
        <button type="button" className="btn danger" disabled={!ok || busy} onClick={supprimer}>{busy ? "Suppression…" : "Supprimer définitivement mon compte"}</button>
        <Link href="/app/compte" className="btn clair">Garder mon compte</Link>
      </div>
    </>
  );
}
