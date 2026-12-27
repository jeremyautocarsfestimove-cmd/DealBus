"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Fonctions propres à l'appli installée (coque Capacitor). Sans effet dans un navigateur.
// 1. Notifications : après connexion, l'appli demande l'accord, inscrit l'appareil et ouvre le bon écran au toucher.
// 2. Verrouillage : si la personne l'a activé dans Mon compte, l'appli demande Face ID ou l'empreinte
//    à l'ouverture et au retour après plus de trente secondes en arrière-plan.
//    C'est un confort contre un regard par-dessus l'épaule, pas une barrière de sécurité : la session reste celle du compte.
/* eslint-disable @typescript-eslint/no-explicit-any */
const cap = () => (typeof window === "undefined" ? null : (window as any).Capacitor);
const natif = () => !!cap()?.isNativePlatform?.();
// Le réglage de verrouillage a été retiré du menu (doublon avec la connexion par Face ID) : on efface le choix resté sur les téléphones
const verrouActif = () => { try { localStorage.removeItem("dealbus_verrou"); } catch { /* stockage indisponible */ } return false; };

export function AppNatif() {
  const chemin = usePathname();
  const inscrit = useRef(false);
  const [verrou, setVerrou] = useState(false);
  const [echec, setEchec] = useState(false);

  // ----- Notifications -----
  useEffect(() => {
    if (!natif() || inscrit.current || !chemin.startsWith("/app")) return;
    const fm = cap()?.Plugins?.FirebaseMessaging;
    if (!fm) return;
    let annule = false;
    (async () => {
      const { data: { session } } = await createClient().auth.getSession();
      if (!session || annule) return;
      inscrit.current = true;
      try {
        const p = await fm.requestPermissions();
        if (p?.receive !== "granted") return;
        const plateforme = cap()?.getPlatform?.();
        const envoyer = (cible: string, type: "fid" | "token") => fetch("/api/push/appareil", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cible, type, plateforme }),
        }).catch(() => {});
        // Le module livre l'identifiant sous le nom « installationId »
        await fm.addListener("registered", (e: any) => { const fid = e?.installationId ?? e?.fid; if (fid) envoyer(fid, "fid"); });
        await fm.addListener("notificationActionPerformed", (e: any) => {
          const lien = e?.notification?.data?.lien;
          if (typeof lien === "string" && lien.startsWith("/")) window.location.assign(lien);
        });
        try { await fm.register(); }
        catch {
          // Ancien mode, si les identifiants d'installation ne sont pas activés dans le projet natif
          const t = await fm.getToken().catch(() => null);
          if (t?.token) envoyer(t.token, "token");
        }
      } catch { /* notifications indisponibles sur cet appareil */ }
    })();
    return () => { annule = true; };
  }, [chemin]);

  // ----- Verrouillage par Face ID ou empreinte -----
  // Une seule vérification à la fois. Lancée trop tôt (appli pas encore au premier plan), iOS l'annule :
  // on attend donc que l'appli soit visible, et on réessaie une fois si le système a coupé la demande.
  const enCours = useRef(false);
  const [detail, setDetail] = useState("");
  async function deverrouiller(essai = 0) {
    const bio = cap()?.Plugins?.NativeBiometric;
    if (!bio) { setVerrou(false); return; }
    if (enCours.current) return;
    enCours.current = true;
    setEchec(false); setDetail("");
    try {
      if (document.visibilityState !== "visible") await new Promise<void>((ok) => { const v = () => { if (document.visibilityState === "visible") { document.removeEventListener("visibilitychange", v); ok(); } }; document.addEventListener("visibilitychange", v); });
      await new Promise((ok) => setTimeout(ok, essai ? 900 : 600));
      await bio.verifyIdentity({ reason: "Déverrouiller DealBus", title: "DealBus", useFallback: true });
      enCours.current = false;
      setVerrou(false);
    } catch (e: any) {
      enCours.current = false;
      const code = String(e?.code ?? "");
      // 11, 13 et annulation par le système : la demande n'a pas pu s'afficher, pas un refus de la personne
      if (!essai && (code === "11" || code === "13" || code === "15" || /system|interactive|foreground/i.test(String(e?.message ?? "")))) { deverrouiller(1); return; }
      setDetail([e?.message, code && `code ${code}`].filter(Boolean).join(", "));
      setEchec(true);
    }
  }

  useEffect(() => {
    if (!natif()) return;
    if (verrouActif()) { setVerrou(true); deverrouiller(); }
    const app = cap()?.Plugins?.App;
    let quitte = 0;
    let poignee: any;
    app?.addListener?.("appStateChange", ({ isActive }: { isActive: boolean }) => {
      if (!isActive) { quitte = Date.now(); return; }
      if (verrouActif() && quitte && Date.now() - quitte > 30000) { setVerrou(true); deverrouiller(); }
    })?.then?.((h: any) => { poignee = h; });
    return () => { poignee?.remove?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function deconnecter() {
    try { await fetch("/api/push/appareil", { method: "DELETE" }); } catch { /* hors ligne */ }
    try { await createClient().auth.signOut(); } catch { /* déjà déconnecté */ }
    try { localStorage.removeItem("dealbus_verrou"); localStorage.removeItem("dealbus_nav"); } catch { /* stockage indisponible */ }
    window.location.replace("/app");
  }

  if (!verrou) return null;
  return (
    <div className="app-verrou" role="dialog" aria-modal="true" aria-label="Appli verrouillée">
      <svg viewBox="0 0 58 58" aria-hidden="true"><rect x="10" y="12" width="38" height="36" rx="7" fill="none" stroke="#E8750A" strokeWidth="3.4" /><path d="M14 30V19q0-3 3-3h24q3 0 3 3v11z" fill="#E8750A" opacity=".28" /><line x1="14" y1="30" x2="44" y2="30" stroke="#E8750A" strokeWidth="2.8" /><circle cx="20.5" cy="39" r="3.6" fill="#E8750A" /><circle cx="37.5" cy="39" r="3.6" fill="#E8750A" /></svg>
      <b>DealBus est verrouillé</b>
      {echec && <p>La vérification n&apos;a pas abouti.{detail ? ` (${detail})` : ""}</p>}
      <button type="button" onClick={() => deverrouiller()}>Déverrouiller</button>
      <button type="button" className="lien" onClick={deconnecter}>Se déconnecter</button>
    </div>
  );
}
