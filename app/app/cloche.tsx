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

// Largeur du bouton rouge une fois la ligne entrouverte, et de la bande montrée par l'indice
const OUVERT = 92;
const INDICE = 64;
const CLE_INDICE = "dealbus_notifs_indice";

// Une notification : un toucher l'ouvre, un glissement vers la gauche montre « Supprimer »,
// un grand glissement (plus de la moitié de la ligne) la supprime directement.
function Ligne({ n, indice, part, onOuvrir, onSupprimer }: { n: Notif; indice: boolean; part: number | null; onOuvrir: () => void; onSupprimer: () => void }) {
  const li = useRef<HTMLLIElement>(null);
  const [x, setX] = useState(0);
  const [tire, setTire] = useState(false);
  const [montre, setMontre] = useState(false); // l'indice est en cours : corbeille seule
  const [sortie, setSortie] = useState<"non" | "glisse" | "ferme">("non");
  const g = useRef({ x0: 0, y0: 0, base: 0, dx: 0, sens: null as null | "h" | "v", actif: false, bouge: false });

  const supprimer = useCallback(() => {
    if (sortie !== "non") return;
    const el = li.current;
    if (el) el.style.height = `${el.offsetHeight}px`;
    setTire(false); setSortie("glisse"); setX(-(el?.offsetWidth ?? 400) - 10);
    setTimeout(() => { setSortie("ferme"); if (el) { el.style.height = "0px"; el.style.opacity = "0"; } }, 190);
    setTimeout(onSupprimer, 470);
  }, [sortie, onSupprimer]);

  // Indice du geste : la première ligne s'entrouvre un instant
  useEffect(() => {
    if (!indice) return;
    setMontre(true);
    const a = setTimeout(() => setX(-INDICE), 350);
    const b = setTimeout(() => setX(0), 1150);
    const c = setTimeout(() => setMontre(false), 1500);
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); };
  }, [indice]);

  // « Tout effacer » : les lignes partent l'une après l'autre
  useEffect(() => {
    if (part === null) return;
    const t = setTimeout(supprimer, part);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  function debut(e: React.PointerEvent) {
    if (sortie !== "non") return;
    g.current = { x0: e.clientX, y0: e.clientY, base: x <= -OUVERT + 1 ? -OUVERT : 0, dx: 0, sens: null, actif: true, bouge: false };
  }
  function mouvement(e: React.PointerEvent) {
    const s = g.current;
    if (!s.actif) return;
    const mx = e.clientX - s.x0, my = e.clientY - s.y0;
    if (!s.sens) {
      if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
      s.sens = Math.abs(mx) > Math.abs(my) ? "h" : "v";
      if (s.sens === "h") { setTire(true); setMontre(false); try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* capture indisponible */ } }
    }
    if (s.sens !== "h") return;
    s.bouge = true;
    s.dx = s.base + mx > 0 ? (s.base + mx) * 0.15 : s.base + mx;
    setX(s.dx);
  }
  function fin() {
    const s = g.current;
    if (!s.actif) return;
    s.actif = false; setTire(false);
    if (s.sens !== "h") return;
    const largeur = li.current?.offsetWidth ?? 320;
    if (-s.dx > largeur * 0.55) supprimer();
    else if (-s.dx > OUVERT * 0.45) setX(-OUVERT);
    else setX(0);
  }
  function toucher() {
    if (g.current.bouge) { g.current.bouge = false; return; } // fin d'un glissement, pas un toucher
    if (x !== 0) { setX(0); return; }                         // ligne entrouverte : on la referme
    onOuvrir();
  }

  const loin = tire && -x > (li.current?.offsetWidth ?? 320) * 0.55;
  return (
    <li ref={li} className={`${x !== 0 || sortie !== "non" ? "vu" : ""}${montre ? " indice" : ""}${loin ? " loin" : ""}`}>
      <button type="button" className="suppr" aria-label="Supprimer cette notification" tabIndex={x !== 0 ? 0 : -1} onClick={supprimer}>
        <span><Ic n="corbeille" /><em>Supprimer</em></span>
      </button>
      <button type="button" className={`ligne${n.lu_le ? "" : " neuve"}${tire ? " tire" : ""}`} style={x ? { transform: `translateX(${x}px)` } : undefined}
        onPointerDown={debut} onPointerMove={mouvement} onPointerUp={fin} onPointerCancel={fin} onClick={toucher}>
        <span className="pt" aria-hidden="true" />
        <span className="tx"><b>{n.titre}</b>{n.corps && <span>{n.corps}</span>}<small>{depuis(n.created_at)}</small></span>
        {n.lien && <Ic n="droite" className="ch" />}
      </button>
    </li>
  );
}

// Cloche en haut à droite des accueils (client, transporteur, administration) :
// un point orange quand il y a du nouveau, la liste des notifications, un toucher pour ouvrir le sujet,
// un glissement vers la gauche pour supprimer.
export function Cloche() {
  const router = useRouter();
  const [liste, setListe] = useState<Notif[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [ouverte, setOuverte] = useState(false);
  const [indice, setIndice] = useState(false);
  const [vidage, setVidage] = useState(false);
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

  const envoyer = (methode: "POST" | "DELETE", corps: object) => fetch("/api/notifications", { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => {});

  function basculer() {
    const suite = !ouverte;
    setOuverte(suite);
    if (!suite) return;
    charger(); setVidage(false);
    // L'indice du geste ne se montre que les trois premières fois
    let vu = 3;
    try { vu = Number(localStorage.getItem(CLE_INDICE) ?? "0") || 0; if (vu < 3) localStorage.setItem(CLE_INDICE, String(vu + 1)); } catch { /* stockage indisponible : pas d'indice */ }
    setIndice(vu < 3);
  }
  function ouvrir(n: Notif) {
    if (!n.lu_le) {
      setListe((l) => l.map((x) => (x.id === n.id ? { ...x, lu_le: new Date().toISOString() } : x)));
      setNonLues((c) => Math.max(0, c - 1));
      envoyer("POST", { id: n.id });
    }
    setOuverte(false);
    if (n.lien && n.lien.startsWith("/")) router.push(n.lien);
  }
  function toutLire() {
    setListe((l) => l.map((x) => (x.lu_le ? x : { ...x, lu_le: new Date().toISOString() })));
    setNonLues(0);
    envoyer("POST", { tout: true });
  }
  function retirer(n: Notif) {
    setListe((l) => l.filter((x) => x.id !== n.id));
    if (!n.lu_le) setNonLues((c) => Math.max(0, c - 1));
    if (!vidage) envoyer("DELETE", { id: n.id });
  }
  function toutEffacer() {
    if (!liste.length || vidage) return;
    setVidage(true);
    envoyer("DELETE", { tout: true });
  }

  return (
    <div className="cloche-b" ref={boite}>
      <button type="button" className="cloche" aria-expanded={ouverte} aria-label={nonLues ? `Notifications, ${nonLues} non lue${nonLues > 1 ? "s" : ""}` : "Notifications"} onClick={basculer}>
        <Ic n="cloche" />{nonLues > 0 && <i className="nb" aria-hidden="true">{nonLues > 9 ? "9+" : nonLues}</i>}
      </button>
      {ouverte && (
        <div className="notifs" role="dialog" aria-label="Notifications">
          <div className="notifs-t">
            <b>Notifications</b>
            <span>
              {nonLues > 0 && <button type="button" onClick={toutLire}>Tout lire</button>}
              {liste.length > 0 && <button type="button" onClick={toutEffacer}>Tout effacer</button>}
            </span>
          </div>
          {liste.length === 0 && <p className="notifs-v">Rien pour l&apos;instant. Les nouveautés qui vous concernent arriveront ici.</p>}
          <ul>
            {liste.map((n, i) => (
              <Ligne key={n.id} n={n} indice={indice && i === 0} part={vidage ? i * 70 : null} onOuvrir={() => ouvrir(n)} onSupprimer={() => retirer(n)} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
