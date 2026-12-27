"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ic } from "./ok";

type Notif = { id: string; titre: string; corps: string; lien: string | null; lu_le: string | null; created_at: string };

const depuis = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  const j = Math.round(min / 1440);
  return j === 1 ? "hier" : j < 30 ? `il y a ${j} jours` : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

// Cloche en haut à droite des accueils (client, transporteur, administration) :
// un point orange quand il y a du nouveau, la liste des notifications, et un toucher pour ouvrir le sujet.
export function Cloche() {
  const router = useRouter();
  const [liste, setListe] = useState<Notif[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [ouverte, setOuverte] = useState(false);
  const boite = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      setListe(j.liste ?? []); setNonLues(j.nonLues ?? 0);
    } catch { /* hors ligne : on garde l'affichage */ }
  }, []);

  useEffect(() => {
    charger();
    const t = setInterval(charger, 60000);
    const retour = () => { if (document.visibilityState === "visible") charger(); };
    document.addEventListener("visibilitychange", retour);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", retour); };
  }, [charger]);

  // Un toucher en dehors referme la liste
  useEffect(() => {
    if (!ouverte) return;
    const dehors = (e: Event) => { if (boite.current && !boite.current.contains(e.target as Node)) setOuverte(false); };
    document.addEventListener("pointerdown", dehors);
    return () => document.removeEventListener("pointerdown", dehors);
  }, [ouverte]);

  const marquer = (corps: object) => fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => {});

  function ouvrir(n: Notif) {
    if (!n.lu_le) {
      setListe((l) => l.map((x) => (x.id === n.id ? { ...x, lu_le: new Date().toISOString() } : x)));
      setNonLues((c) => Math.max(0, c - 1));
      marquer({ id: n.id });
    }
    setOuverte(false);
    if (n.lien && n.lien.startsWith("/")) router.push(n.lien);
  }
  function toutLire() {
    setListe((l) => l.map((x) => (x.lu_le ? x : { ...x, lu_le: new Date().toISOString() })));
    setNonLues(0);
    marquer({ tout: true });
  }

  return (
    <div className="cloche-b" ref={boite}>
      <button type="button" className="cloche" aria-expanded={ouverte} aria-label={nonLues ? `Notifications, ${nonLues} non lue${nonLues > 1 ? "s" : ""}` : "Notifications"} onClick={() => { setOuverte((o) => !o); if (!ouverte) charger(); }}>
        <Ic n="cloche" />{nonLues > 0 && <i />}
      </button>
      {ouverte && (
        <div className="notifs" role="dialog" aria-label="Notifications">
          <div className="notifs-t"><b>Notifications</b>{nonLues > 0 && <button type="button" onClick={toutLire}>Tout lire</button>}</div>
          {liste.length === 0 && <p className="notifs-v">Rien pour l&apos;instant. Les nouveautés qui vous concernent arriveront ici.</p>}
          <ul>
            {liste.map((n) => (
              <li key={n.id}>
                <button type="button" className={n.lu_le ? "" : "neuve"} onClick={() => ouvrir(n)}>
                  <span className="pt" aria-hidden="true" />
                  <span className="tx"><b>{n.titre}</b>{n.corps && <span>{n.corps}</span>}<small>{depuis(n.created_at)}</small></span>
                  {n.lien && <Ic n="droite" className="ch" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
