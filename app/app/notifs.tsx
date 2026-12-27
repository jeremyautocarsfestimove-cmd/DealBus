"use client";

import { useEffect, useState } from "react";

// État des notifications sur ce téléphone, avec un bouton pour les activer et le détail en cas d'échec.
/* eslint-disable @typescript-eslint/no-explicit-any */
const cap = () => (typeof window === "undefined" ? null : (window as any).Capacitor);

// « essai » ajoute le bouton de notification d'essai (administration seulement).
export function Notifs({ essai: avecEssai = false }: { essai?: boolean }) {
  const [etat, setEtat] = useState<{ natif: boolean; module: boolean; accord: string } | null>(null);
  const [journal, setJournal] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const noter = (l: string) => setJournal((j) => [...j, l]);

  async function lire() {
    const c = cap();
    const fm = c?.Plugins?.FirebaseMessaging;
    let accord = "inconnu";
    if (fm) { try { accord = (await fm.checkPermissions())?.receive ?? "inconnu"; } catch (e: any) { accord = `erreur : ${e?.message ?? e}`; } }
    setEtat({ natif: !!c?.isNativePlatform?.(), module: !!fm, accord });
  }
  useEffect(() => { lire(); }, []);

  async function activer() {
    const fm = cap()?.Plugins?.FirebaseMessaging;
    if (!fm) return;
    setBusy(true); setJournal([]);
    try {
      const p = await fm.requestPermissions();
      noter(`Autorisation : ${p?.receive}`);
      if (p?.receive === "granted") {
        const recu = new Promise<string | null>((ok) => {
          const t = setTimeout(() => ok(null), 15000);
          fm.addListener("registered", (e: any) => { clearTimeout(t); ok(e?.installationId ?? e?.fid ?? null); });
        });
        await fm.register();
        noter("Enregistrement demandé à Firebase.");
        const fid = await recu;
        if (!fid) noter("Aucun identifiant reçu de Firebase après 15 secondes.");
        else {
          const r = await fetch("/api/push/appareil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cible: fid, type: "fid", plateforme: cap()?.getPlatform?.() }) });
          noter(r.ok ? "Téléphone enregistré : les notifications peuvent arriver." : `Enregistrement refusé par le serveur (${r.status}).`);
        }
      } else if (p?.receive === "denied") noter("Refusé sur ce téléphone : à réactiver dans Réglages, DealBus, Notifications.");
    } catch (e: any) { noter(`Erreur : ${e?.message ?? String(e)}`); }
    setBusy(false); lire();
  }

  async function essai() {
    setBusy(true); setJournal([]);
    try {
      const r = await fetch("/api/push/test", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) noter(`Erreur : ${j.error ?? r.status}`);
      else noter(j.envoyes ? "Notification d'essai envoyée : elle arrive dans quelques secondes (verrouillez l'écran ou quittez l'appli pour la voir)." : "Aucun envoi accepté par Firebase : réenregistrez ce téléphone, puis réessayez.");
    } catch (e: any) { noter(`Erreur : ${e?.message ?? String(e)}`); }
    setBusy(false);
  }

  if (!etat) return null;
  const accords: Record<string, string> = { granted: "accordée", denied: "refusée", prompt: "pas encore demandée", "prompt-with-rationale": "pas encore demandée" };
  return (
    <div className="bloc">
      <span className="t">Notifications sur ce téléphone</span>
      <span className="s">{!etat.natif ? "Disponibles uniquement dans l'appli installée." : !etat.module ? "Module de notifications absent de cette version de l'appli." : `Autorisation ${accords[etat.accord] ?? etat.accord}.`}</span>
      {etat.natif && etat.module && <button type="button" className="btn clair" disabled={busy} onClick={activer}>{busy ? "En cours…" : etat.accord === "granted" ? "Réenregistrer ce téléphone" : "Activer les notifications"}</button>}
      {avecEssai && etat.natif && etat.module && etat.accord === "granted" && <button type="button" className="btn clair" disabled={busy} onClick={essai}>Envoyer une notification d&apos;essai</button>}
      {journal.map((l, i) => <span key={i} className={l.startsWith("Erreur") || l.includes("refusé") || l.startsWith("Aucun") ? "erreur" : "s"}>{l}</span>)}
    </div>
  );
}
