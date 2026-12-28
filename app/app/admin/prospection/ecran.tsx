"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Liste = "transporteurs" | "clients";
type Prospect = { id: string; email: string; societe?: string | null; nom?: string | null; departement: string | null; statut: string; envoye_le: string | null; erreur: string | null; relance_le: string | null; nb_relances: number | null };
type Auto = { installe: boolean; actif: boolean; par_jour: number; dernier_envoi: string | null; dernier_resultat: string | null; restants: number; cible?: string };

const STATUTS: [string, string, string][] = [["a_contacter", "À contacter", "bleu"], ["envoye", "Envoyés", "vert"], ["inscrit", "Inscrits", "vert"], ["stop", "Stop", "or"], ["erreur", "Erreurs", "or"]];
const UN: Record<string, string> = { a_contacter: "À contacter", envoye: "Envoyé", inscrit: "Inscrit", stop: "Stop", erreur: "Erreur" };
const nb = (n: number) => n.toLocaleString("fr-FR");
const le = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "");

// Écran de prospection de l'appli. Mêmes routes que l'administration du site, rien n'est dupliqué côté serveur.
export function Prospection({ liste }: { liste: Liste }) {
  const supabase = useMemo(() => createClient(), []);
  const api = liste === "clients" ? "/api/admin/prospection-clients" : "/api/admin/prospection";
  const table = liste === "clients" ? "prospects_clients" : "prospects";
  const champNom = liste === "clients" ? "nom" : "societe";
  const [stats, setStats] = useState<Record<string, number>>({});
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [filtre, setFiltre] = useState("a_contacter");
  const [recherche, setRecherche] = useState("");
  const [limite, setLimite] = useState(30);
  const [occupe, setOccupe] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [confirme, setConfirme] = useState<{ texte: string; action: () => void } | null>(null);
  const [emailTest, setEmailTest] = useState("");
  const [auto, setAuto] = useState<Auto | null>(null);
  const [parJour, setParJour] = useState(30);
  const fichier = useRef<HTMLInputElement>(null);

  const chargerStats = useCallback(async () => {
    const r = await Promise.all(STATUTS.map(([s]) => supabase.from(table).select("*", { count: "exact", head: true }).eq("statut", s)));
    setStats(Object.fromEntries(STATUTS.map(([s], i) => [s, r[i].count ?? 0])));
  }, [supabase, table]);
  const chargerListe = useCallback(async () => {
    let q = supabase.from(table).select("*");
    const terme = recherche.trim().replaceAll("%", "").replaceAll(",", " ");
    if (terme) q = q.or(`email.ilike.%${terme}%,${champNom}.ilike.%${terme}%,departement.ilike.%${terme}%`);
    else q = q.eq("statut", filtre);
    const { data } = await q.order("created_at", { ascending: true }).limit(50);
    setProspects((data ?? []) as Prospect[]);
  }, [supabase, table, champNom, filtre, recherche]);
  const chargerAuto = useCallback(async () => {
    const res = await fetch(`/api/admin/campagnes-auto?liste=${liste}`).then((r) => r.json()).catch(() => null);
    if (!res?.ok) return;
    // Le serveur compte par cible (toutes, écoles, mairies) : l'appli affiche le total
    setAuto({ ...res, restants: typeof res.restants === "object" && res.restants ? Number(res.restants.toutes ?? 0) : Number(res.restants ?? 0) });
    if (res.installe) setParJour(res.par_jour);
  }, [liste]);
  useEffect(() => { chargerStats(); chargerAuto(); }, [chargerStats, chargerAuto]);
  useEffect(() => { const t = setTimeout(chargerListe, 300); return () => clearTimeout(t); }, [chargerListe]);

  // Appel d'une action, avec le message de fin
  async function appeler(cle: string, corps: object, fin: (res: any) => string) { // eslint-disable-line @typescript-eslint/no-explicit-any
    setOccupe(cle); setMessage(null); setConfirme(null);
    try {
      // Côté clients, le serveur attend la cible d'envoi : on garde celle réglée sur le site
      const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(liste === "clients" ? { cible: auto?.cible ?? "toutes", ...corps } : corps) });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(res.error ?? "L'action n'a pas abouti.");
      setMessage({ ok: true, texte: fin(res) });
      await Promise.all([chargerStats(), chargerListe(), chargerAuto()]);
    } catch (e) { setMessage({ ok: false, texte: (e as Error).message }); }
    setOccupe(null);
  }

  async function importer(f: File) {
    setOccupe("import"); setMessage(null);
    try {
      const brut = (await f.text()).replace(/^\uFEFF/, "");
      const sep = brut.split("\n")[0].includes(";") ? ";" : ",";
      const lignes = brut.split(/\r?\n/).filter((l) => l.trim());
      const tetes = lignes[0].split(sep).map((h) => h.trim().toLowerCase());
      const iMail = tetes.findIndex((h) => h.includes("mail"));
      const iNom = tetes.findIndex((h) => ["nom", "societe", "société", "raison", "asso", "contact"].some((m) => h.includes(m)));
      const iDep = tetes.findIndex((h) => ["dep", "dpt", "cp"].some((m) => h.includes(m)));
      if (iMail < 0) throw new Error(`Colonne e-mail introuvable (en-têtes : ${tetes.join(", ")}).`);
      const contacts = lignes.slice(1).map((l) => { const c = l.split(sep); return { email: c[iMail] ?? "", [champNom]: iNom >= 0 ? c[iNom] : "", departement: iDep >= 0 ? c[iDep] : "" }; });
      const t = { valides: 0, nouveaux: 0, deja_connus: 0 };
      // Par lots de 2000 : un gros fichier dépasse la taille admise par le serveur
      for (let i = 0; i < contacts.length; i += 2000) {
        setMessage({ ok: true, texte: `Import en cours : ${nb(Math.min(i + 2000, contacts.length))} sur ${nb(contacts.length)} lignes.` });
        const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "import", contacts: contacts.slice(i, i + 2000) }) });
        const res = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(res.error ?? "Import impossible.");
        t.valides += res.valides ?? 0; t.nouveaux += res.nouveaux ?? 0; t.deja_connus += res.deja_connus ?? 0;
      }
      setMessage({ ok: true, texte: `Import terminé : ${nb(t.valides)} adresses valides, ${nb(t.nouveaux)} nouvelles, ${nb(t.deja_connus)} déjà connues.` });
      await Promise.all([chargerStats(), chargerListe()]);
    } catch (e) { setMessage({ ok: false, texte: (e as Error).message }); }
    setOccupe(null);
    if (fichier.current) fichier.current.value = "";
  }

  async function reglerAuto(actif: boolean) {
    setOccupe("auto"); setMessage(null); setConfirme(null);
    const res = await fetch("/api/admin/campagnes-auto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ liste, actif, par_jour: parJour, cible: auto?.cible ?? "toutes" }) }).then((r) => r.json()).catch(() => ({ error: "Réseau indisponible." }));
    setOccupe(null);
    if (res.error) { setMessage({ ok: false, texte: res.error }); return; }
    setMessage({ ok: true, texte: res.actif ? `Envoi automatique activé : ${res.par_jour} e-mails par jour, du lundi au vendredi.` : "Envoi automatique coupé." });
    chargerAuto();
  }

  const aContacter = stats.a_contacter ?? 0;
  const vague = Math.min(limite, aContacter);
  const pluriel = (n: number) => (n > 1 ? "s" : "");
  const jours = auto && auto.restants > 0 ? Math.ceil(auto.restants / Math.max(parJour, 1)) : 0;

  return (
    <>
      <div className="groupe">
        {STATUTS.map(([s, nom]) => (
          <button key={s} type="button" className="rang nb" onClick={() => { setRecherche(""); setFiltre(s); }}><b>{nom}</b><small>{nb(stats[s] ?? 0)}</small><span /></button>
        ))}
      </div>

      {message && <p className={message.ok ? "s" : "erreur"} role="status">{message.texte}</p>}
      {confirme && (
        <div className="bloc">
          <div className="confirme">
            <p className="s">{confirme.texte}</p>
            <div className="duo">
              <button type="button" className="btn clair" onClick={() => setConfirme(null)}>Annuler</button>
              <button type="button" className="btn" onClick={confirme.action}>Je confirme</button>
            </div>
          </div>
        </div>
      )}

      {auto?.installe && (
        <>
          <h2>Envoi automatique</h2>
          <div className="bloc">
            <div className="ligne"><span className={`pu ${auto.actif ? "vert" : "bleu"}`}>{auto.actif ? "Activé" : "Coupé"}</span><span className="s">du lundi au vendredi, vers 9 h</span></div>
            <label className="champ"><small>E-mails par jour</small><input type="number" inputMode="numeric" min={1} max={1000} value={parJour} onChange={(e) => setParJour(Math.min(Math.max(Number(e.target.value) || 1, 1), 1000))} /></label>
            <span className="s">{nb(auto.restants)} à contacter{jours ? `, soit environ ${nb(jours)} jour${pluriel(jours)} ouvré${pluriel(jours)} à ce rythme` : ""}. {auto.dernier_envoi ? `Dernier envoi le ${le(auto.dernier_envoi)} (${auto.dernier_resultat ?? "sans détail"}).` : "Aucun envoi automatique pour l'instant."} Les relances restent manuelles.</span>
            {auto.actif ? (
              <div className="duo">
                <button type="button" className="btn clair" disabled={!!occupe} onClick={() => reglerAuto(false)}>Couper</button>
                <button type="button" className="btn" disabled={!!occupe} onClick={() => reglerAuto(true)}>Enregistrer</button>
              </div>
            ) : (
              <button type="button" className="btn" disabled={!!occupe} onClick={() => setConfirme({ texte: `Activer l'envoi automatique ? ${parJour} e-mails partiront chaque matin, du lundi au vendredi, aux prochains prospects « à contacter ».`, action: () => reglerAuto(true) })}>Activer</button>
            )}
          </div>
        </>
      )}

      <h2>Envoyer une vague</h2>
      <div className="bloc">
        <label className="champ"><small>Nombre d&apos;e-mails</small><input type="number" inputMode="numeric" min={1} max={1000} value={limite} onChange={(e) => setLimite(Math.min(Math.max(Number(e.target.value) || 1, 1), 1000))} /></label>
        <div className="onglets">{[30, 50, 100, 250].map((n) => <button key={n} type="button" className={limite === n ? "on" : ""} onClick={() => setLimite(n)}>{n}</button>)}</div>
        <button type="button" className="btn" disabled={!!occupe || !aContacter} onClick={() => setConfirme({ texte: `Envoyer l'e-mail de prospection aux ${nb(vague)} prochains prospects « à contacter » ? Les e-mails partent pour de bon.`, action: () => appeler("envoi", { action: "envoyer", limite }, (r) => `Vague terminée : ${r.envoyes} envoyé${pluriel(r.envoyes)}${r.erreurs ? `, ${r.erreurs} erreur${pluriel(r.erreurs)}` : ""}.`) })}>{occupe === "envoi" ? "Envoi en cours…" : `Envoyer à ${nb(vague)} prospect${pluriel(vague)}`}</button>
        {liste === "transporteurs" && (
          <button type="button" className="btn clair" disabled={!!occupe} onClick={() => setConfirme({ texte: `Envoyer la relance aux ${limite} prospects « envoyés » les plus anciens ? Seuls ceux contactés depuis plus de 7 jours la reçoivent, 2 relances au plus par prospect, 14 jours entre deux.`, action: () => appeler("relance_masse", { action: "relance_masse", limite }, (r) => (r.envoyes ? `Relances envoyées : ${r.envoyes}${r.erreurs ? `, ${r.erreurs} erreur${pluriel(r.erreurs)}` : ""}.` : `Aucune relance envoyée : ${r.note ?? "aucun prospect concerné"}.`)) })}>{occupe === "relance_masse" ? "Relance en cours…" : "Relancer les plus anciens"}</button>
        )}
      </div>

      <h2>Tester avant d&apos;envoyer</h2>
      <div className="bloc">
        <label className="champ"><small>Recevoir l&apos;e-mail à cette adresse</small><input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" placeholder="vous@exemple.fr" value={emailTest} onChange={(e) => setEmailTest(e.target.value)} /></label>
        <div className="duo">
          <button type="button" className="btn clair" disabled={!!occupe || !emailTest.trim()} onClick={() => appeler("test", { action: "test", email: emailTest.trim() }, (r) => `E-mail de test envoyé à ${r.envoye_a}, objet précédé de [TEST].`)}>Premier e-mail</button>
          {liste === "transporteurs"
            ? <button type="button" className="btn clair" disabled={!!occupe || !emailTest.trim()} onClick={() => appeler("test", { action: "test_relance", email: emailTest.trim() }, (r) => `Relance de test envoyée à ${r.envoye_a}, objet précédé de [TEST].`)}>Relance</button>
            : <a className="btn clair" href={`${api}?preview=1`} target="_blank" rel="noreferrer">Voir l&apos;e-mail</a>}
        </div>
        {liste === "transporteurs" && <div className="duo"><a className="btn clair" href={`${api}?preview=1`} target="_blank" rel="noreferrer">Voir l&apos;e-mail</a><a className="btn clair" href={`${api}?preview=relance`} target="_blank" rel="noreferrer">Voir la relance</a></div>}
      </div>

      <h2>Ajouter des prospects</h2>
      <div className="bloc">
        <span className="s">Fichier CSV avec une colonne e-mail, et si possible le nom et le département. Les adresses déjà connues sont ignorées.</span>
        <input ref={fichier} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importer(f); }} />
        <button type="button" className="btn clair" disabled={!!occupe} onClick={() => fichier.current?.click()}>{occupe === "import" ? "Import en cours…" : "Choisir un fichier CSV"}</button>
      </div>

      <h2>Prospects</h2>
      <label className="champ"><small>Rechercher dans toute la liste</small><input type="search" placeholder="E-mail, nom ou département" value={recherche} onChange={(e) => setRecherche(e.target.value)} enterKeyHint="search" autoCapitalize="none" /></label>
      {!recherche.trim() && <div className="onglets">{STATUTS.map(([s, nom]) => <button key={s} type="button" className={filtre === s ? "on" : ""} onClick={() => setFiltre(s)}>{nom}</button>)}</div>}
      {prospects.map((p) => {
        const nom = (liste === "clients" ? p.nom : p.societe) || p.email;
        const stop = p.statut === "stop";
        return (
          <div key={p.id} className="bloc">
            <div className="ligne"><span className={`pu ${STATUTS.find(([s]) => s === p.statut)?.[2] ?? "bleu"}`}>{UN[p.statut] ?? p.statut}</span><span className="s">{p.departement ? `Dép. ${p.departement}` : ""}</span></div>
            <span className="t coupe">{nom}</span>
            {nom !== p.email && <span className="s coupe">{p.email}</span>}
            <span className="s">{p.envoye_le ? `Envoyé le ${le(p.envoye_le)}` : "Pas encore contacté"}{p.nb_relances ? `, ${p.nb_relances} relance${pluriel(p.nb_relances)}${p.relance_le ? ` (dernière le ${le(p.relance_le)})` : ""}` : ""}{p.erreur ? `. Erreur : ${p.erreur}` : ""}</span>
            {p.statut === "envoye" && <button type="button" className="btn clair" disabled={!!occupe} onClick={() => setConfirme({ texte: `Envoyer une relance à ${p.email} ?`, action: () => appeler(p.id, { action: "relance", email: p.email }, (r) => `Relance envoyée à ${p.email} (n° ${r.relances}).`) })}>{occupe === p.id ? "Envoi…" : "Relancer"}</button>}
            <button type="button" className="btn clair" disabled={!!occupe} onClick={() => appeler(p.id, { action: "stop", email: p.email, retour: stop }, () => (stop ? `${p.email} peut de nouveau être contacté.` : `${p.email} ne sera plus contacté.`))}>{stop ? "Réautoriser" : "Ne plus contacter"}</button>
          </div>
        );
      })}
      {!prospects.length && <p className="s c">Aucun prospect dans cette liste.</p>}
      {prospects.length === 50 && <p className="s c">50 premiers affichés. Utilisez la recherche pour trouver une adresse.</p>}
    </>
  );
}
