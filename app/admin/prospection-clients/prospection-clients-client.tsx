"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EnvoiAuto } from "@/components/admin/EnvoiAuto";
import { ORIGINES } from "@/lib/prospection-clients";

type Prospect = {
  id: string; email: string; nom: string | null; departement: string | null;
  statut: string; envoye_le: string | null; erreur: string | null;
  relance_le: string | null; nb_relances: number | null; cible: string | null;
};

type Cible = "toutes" | "ecole" | "mairie";
const CIBLES: { id: Cible; label: string }[] = [
  { id: "toutes", label: "Toutes" }, { id: "ecole", label: "Écoles" }, { id: "mairie", label: "Mairies" },
];
const ETIQUETTES: Record<string, { label: string; classe: string }> = {
  ecole: { label: "École", classe: "bg-[#FFF4E0] text-[#B26A00]" },
  mairie: { label: "Mairie", classe: "bg-[#E8EEFF] text-[#3451B2]" },
  groupe: { label: "Autre", classe: "bg-[#EEF0F4] text-[#4A5060]" },
};

const STATUTS: Record<string, { label: string; classe: string }> = {
  a_contacter: { label: "À contacter", classe: "bg-[#E8EEFF] text-[#3451B2]" },
  envoye: { label: "Envoyé", classe: "bg-[#E6F6EE] text-[#1A7F52]" },
  stop: { label: "STOP", classe: "bg-rouge-dim text-rouge" },
  erreur: { label: "Erreur", classe: "bg-[#FFF4E0] text-[#B26A00]" },
  inscrit: { label: "Inscrit ✓", classe: "bg-[#E6F6EE] text-[#1A7F52]" },
};

export function ProspectionClientsClient() {
  const supabase = useMemo(() => createClient(), []);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({ a_contacter: 0, envoye: 0, stop: 0, erreur: 0, inscrit: 0 });
  const [filtre, setFiltre] = useState<string>("tous");
  const [cible, setCible] = useState<Cible>("toutes");
  const [recherche, setRecherche] = useState("");
  const [limite, setLimite] = useState(40);
  const [occupied, setOccupied] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<{ titre: string; lignes: string[]; action: () => void } | null>(null);
  const [origines, setOrigines] = useState<{ origine: string; statut: string }[]>([]);
  const [emailTest, setEmailTest] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  // Compteurs calculés côté serveur : la table peut contenir plus de 100 000
  // lignes, on ne charge jamais tout dans le navigateur.
  const chargerStats = useCallback(async () => {
    const statuts = ["a_contacter", "envoye", "stop", "erreur", "inscrit"] as const;
    const counts = await Promise.all(
      statuts.map((s) => {
        const q = supabase.from("prospects_clients").select("*", { count: "exact", head: true }).eq("statut", s);
        return cible === "toutes" ? q : q.eq("cible", cible);
      })
    );
    const s: Record<string, number> = {};
    statuts.forEach((k, i) => { s[k] = counts[i].count ?? 0; });
    setStats(s);
  }, [supabase, cible]);

  // Liste filtrée côté serveur (200 lignes maximum affichées).
  const chargerListe = useCallback(async () => {
    let q = supabase.from("prospects_clients").select("*");
    if (filtre !== "tous") q = q.eq("statut", filtre);
    if (cible !== "toutes") q = q.eq("cible", cible);
    const terme = recherche.trim();
    if (terme) {
      const t = terme.replaceAll("%", "").replaceAll(",", " ");
      q = q.or(`email.ilike.%${t}%,nom.ilike.%${t}%,departement.ilike.%${t}%`);
    }
    const { data } = await q.order("created_at", { ascending: true }).limit(200);
    setProspects((data ?? []) as Prospect[]);
  }, [supabase, filtre, cible, recherche]);

  const charger = useCallback(async () => {
    await Promise.all([chargerStats(), chargerListe()]);
  }, [chargerStats, chargerListe]);

  useEffect(() => { chargerStats(); }, [chargerStats]);
  useEffect(() => {
    const t = setTimeout(chargerListe, 300);
    return () => clearTimeout(t);
  }, [chargerListe]);

  // Demandes arrivées par un lien des mails de prospection
  useEffect(() => {
    supabase.from("demandes").select("origine, statut").not("origine", "is", null)
      .then(({ data }) => setOrigines((data ?? []) as { origine: string; statut: string }[]));
  }, [supabase]);

  const visibles = prospects;

  // ---------- Import CSV ----------
  async function importer(file: File) {
    setOccupied("import");
    setMessage(null);
    try {
      const raw = (await file.text()).replace(/^\uFEFF/, "");
      const sep = raw.split("\n")[0].includes(";") ? ";" : ",";
      const lignes = raw.split(/\r?\n/).filter((l) => l.trim());
      const entetes = lignes[0].split(sep).map((h) => h.trim().toLowerCase());
      const idx = {
        email: entetes.findIndex((h) => h.includes("mail")),
        nom: entetes.findIndex((h) => h.includes("nom") || h.includes("societe") || h.includes("société") || h.includes("asso") || h.includes("contact")),
        dept: entetes.findIndex((h) => h.includes("dep") || h.includes("dpt") || h.includes("cp")),
      };
      if (idx.email < 0) throw new Error(`Colonne email introuvable (en-têtes : ${entetes.join(", ")})`);
      const contacts = lignes.slice(1).map((l) => {
        const c = l.split(sep);
        return {
          email: c[idx.email] ?? "",
          nom: idx.nom >= 0 ? c[idx.nom] : "",
          departement: idx.dept >= 0 ? c[idx.dept] : "",
        };
      });
      // Envoi par lots de 2000 : les gros fichiers dépassent la limite de
      // taille de requête du serveur (Request Entity Too Large).
      const totaux = { recus: 0, valides: 0, nouveaux: 0, deja_connus: 0 };
      for (let i = 0; i < contacts.length; i += 2000) {
        const lot = contacts.slice(i, i + 2000);
        setMessage(`Import en cours… ${Math.min(i + 2000, contacts.length)} / ${contacts.length} lignes envoyées.`);
        const r = await fetch("/api/admin/prospection-clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "import", contacts: lot }),
        });
        const res = await r.json();
        if (!r.ok) throw new Error(res.error ?? "import impossible");
        totaux.recus += res.recus ?? 0;
        totaux.valides += res.valides ?? 0;
        totaux.nouveaux += res.nouveaux ?? 0;
        totaux.deja_connus += res.deja_connus ?? 0;
      }
      setMessage(`Import : ${totaux.valides} adresses valides · ${totaux.nouveaux} nouvelles · ${totaux.deja_connus} déjà connues.`);
      await charger();
    } catch (e) {
      setMessage(`❌ ${(e as Error).message}`);
    } finally {
      setOccupied(null);
    }
  }

  // ---------- Envoi d'une vague ----------
  function demanderVague() {
    setDialogue({
      titre: cible === "ecole" ? "Envoyer une vague aux écoles ?" : cible === "mairie" ? "Envoyer une vague aux mairies ?" : "Envoyer une vague ?",
      lignes: [`L'email de prospection partira aux ${Math.min(limite, stats.a_contacter)} prochaines fiches « À contacter » (cible : ${CIBLES.find((c) => c.id === cible)!.label.toLowerCase()}).`],
      action: envoyerVague,
    });
  }

  async function envoyerVague() {
    setOccupied("envoi");
    setMessage(null);
    try {
      const r = await fetch("/api/admin/prospection-clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "envoyer", limite, cible }),
      });
      const res = await r.json();
      if (!r.ok) throw new Error(res.error ?? "envoi impossible");
      setMessage(`Vague terminée : ${res.envoyes} envoyé${res.envoyes > 1 ? "s" : ""}${res.erreurs ? ` · ${res.erreurs} erreur(s)` : ""}.`);
      await charger();
    } catch (e) {
      setMessage(`❌ ${(e as Error).message}`);
    } finally {
      setOccupied(null);
    }
  }

  // ---------- Envoi de test ----------
  async function envoyerTest(version: "ecole" | "mairie") {
    if (!emailTest.trim()) return;
    setOccupied("test");
    setMessage(null);
    try {
      const r = await fetch("/api/admin/prospection-clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", email: emailTest, cible: version }),
      });
      const res = await r.json();
      if (!r.ok) throw new Error(res.error ?? "envoi impossible");
      setMessage(`✉️ Test version ${version === "ecole" ? "école" : "mairie"} envoyé à ${res.envoye_a} (objet préfixé [TEST]) — vérifiez la boîte de réception.`);
    } catch (e) {
      setMessage(`❌ ${(e as Error).message}`);
    } finally {
      setOccupied(null);
    }
  }

  // ---------- Relance individuelle ----------
  function demanderRelance(p: Prospect) {
    const dernier = p.relance_le ?? p.envoye_le;
    const quand = dernier ? new Date(dernier).toLocaleDateString("fr-FR") : "—";
    setDialogue({
      titre: `Relancer ${p.nom ?? p.email} ?`,
      lignes: [
        `Un email de relance (version courte) partira à ${p.email}.`,
        `Dernier contact : ${quand}${p.nb_relances ? ` · déjà ${p.nb_relances} relance(s)` : ""}.`,
      ],
      action: () => relancer(p),
    });
  }

  async function relancer(p: Prospect) {
    setOccupied(p.id);
    try {
      const r = await fetch("/api/admin/prospection-clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "relance", email: p.email }),
      });
      const res = await r.json();
      if (!r.ok) throw new Error(res.error ?? "relance impossible");
      setMessage(`↻ Relance envoyée à ${p.email} (n°${res.relances}).`);
      await charger();
    } catch (e) {
      setMessage(`❌ ${(e as Error).message}`);
    } finally {
      setOccupied(null);
    }
  }

  // ---------- STOP / réarmer ----------
  async function basculerStop(p: Prospect) {
    const retour = p.statut === "stop";
    await fetch("/api/admin/prospection-clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "stop", email: p.email, retour }),
    });
    await charger();
  }

  return (
    <main>
      <div className="flex items-center justify-between flex-wrap gap-4 mb-8">
        <div>
          <h1 className="crm-titre">Prospection clients</h1>
        </div>
      </div>

      {/* ---------- Stats ---------- */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
        {Object.entries(STATUTS).map(([k, v]) => (
          <button key={k} onClick={() => setFiltre(filtre === k ? "tous" : k)}
            className={`card text-left transition-opacity ${filtre !== "tous" && filtre !== k ? "opacity-40" : ""}`}>
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-blanc-faint mb-1">{v.label}</p>
            <p className="crm-kpi-num">{stats[k] ?? 0}</p>
          </button>
        ))}
      </div>

      <EnvoiAuto liste="clients" />

      {/* ---------- Résultat des mails ---------- */}
      <div className="card mb-8">
        <p className="label">Demandes venues des mails</p>
        {origines.length ? (
          <ul className="text-sm divide-y divide-ligne">
            {Object.entries(ORIGINES).filter(([k]) => origines.some((o) => o.origine === k)).map(([k, label]) => {
              const l = origines.filter((o) => o.origine === k);
              const c = l.filter((o) => o.statut === "confirmee").length;
              return (
                <li key={k} className="flex justify-between gap-4 py-2">
                  <span>{label}</span>
                  <span className="text-right"><strong>{l.length}</strong> demande{l.length > 1 ? "s" : ""}, {c} confirmée{c > 1 ? "s" : ""}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-blanc-dim">Aucune pour l&apos;instant. Le suivi compte les demandes faites depuis les liens des mails envoyés à partir du 28 décembre 2026.</p>
        )}
      </div>

      {/* ---------- Cible : compteurs, liste et vague manuelle ---------- */}
      <div className="flex flex-wrap items-center gap-2 mb-4" role="group" aria-label="Cible">
        {CIBLES.map((c) => (
          <button key={c.id} type="button" aria-pressed={cible === c.id} onClick={() => setCible(c.id)}
            className={cible === c.id ? "btn-primary" : "btn-ghost"}>
            {c.label}
          </button>
        ))}
        <span className="text-sm text-blanc-dim">Filtre les compteurs, la liste et la vague manuelle.</span>
      </div>

      {/* ---------- Actions ---------- */}
      <div className="card mb-8">
        <div className="flex flex-wrap items-end gap-5">
          <div>
            <label className="label">Importer un fichier CSV</label>
            <input type="file" accept=".csv,text/csv" disabled={occupied !== null}
              onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])}
              className="block w-full max-w-full text-sm text-blanc-dim file:mr-4 file:btn-ghost file:cursor-pointer" />
            <p className="font-mono text-[10.5px] text-blanc-faint mt-1.5">
              Colonnes détectées automatiquement : email (obligatoire), nom/société/association, département.
            </p>
          </div>
          <div className="w-full lg:w-auto lg:ml-auto flex flex-wrap items-end gap-3">
            <div>
              <label className="label">Taille de vague</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number" min={1} max={1000} step={1}
                  className="input !w-28 shrink-0"
                  value={limite}
                  onChange={(e) => setLimite(Math.min(Math.max(Number(e.target.value) || 1, 1), 1000))}
                />
                <div className="flex gap-1">
                  {[30, 50, 100, 250, 500].map((n) => (
                    <button key={n} type="button"
                      onClick={() => setLimite(n)}
                      className={`font-mono text-[11px] px-2 py-1 rounded-sm border transition
                        ${limite === n ? "border-ambre text-ambre-fort" : "border-ligne text-blanc-faint hover:text-blanc-dim"}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button className="btn-primary w-full lg:w-auto disabled:opacity-50"
              disabled={occupied !== null || !stats.a_contacter}
              onClick={demanderVague}>
              {occupied === "envoi" ? "Envoi en cours…" : cible === "ecole" ? "Envoyer aux écoles →" : cible === "mairie" ? "Envoyer aux mairies →" : "Envoyer une vague →"}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3 border-t border-ligne mt-5 pt-5">
          <div className="w-full lg:w-auto lg:flex-1 lg:min-w-[240px]">
            <label className="label">Envoyer un email de test à une adresse</label>
            <input className="input w-full" type="email" placeholder="votre@adresse.fr"
              value={emailTest} onChange={(e) => setEmailTest(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2 w-full lg:flex lg:w-auto">
          <button className="btn-ghost disabled:opacity-50"
            disabled={occupied !== null || !emailTest.trim()}
            onClick={() => envoyerTest("ecole")}>
            {occupied === "test" ? "Envoi…" : "Tester version école"}
          </button>
          <button className="btn-ghost disabled:opacity-50"
            disabled={occupied !== null || !emailTest.trim()}
            onClick={() => envoyerTest("mairie")}>
            {occupied === "test" ? "Envoi…" : "Tester version mairie"}
          </button>
          <a href="/api/admin/prospection-clients?preview=1&cible=ecole" target="_blank" className="btn-ghost">Aperçu école</a>
          <a href="/api/admin/prospection-clients?preview=1&cible=mairie" target="_blank" className="btn-ghost">Aperçu mairie</a>
          </div>
        </div>
        {message && (
          <p className="font-mono text-xs text-blanc-dim border-t border-ligne mt-5 pt-4">{message}</p>
        )}
        <p className="font-mono text-[10.5px] text-blanc-faint border-t border-ligne mt-4 pt-3">
          Cadence conseillée : 30/jour les 3 premiers jours, puis 40-50/jour maximum.
          Une adresse déjà contactée ne peut jamais recevoir deux fois l&apos;email.
          Chaque e-mail porte un lien de désinscription : un clic passe la ligne en STOP. Si quelqu&apos;un répond « STOP » sur contact@dealbus.fr : bouton STOP sur sa ligne ci-dessous.
        </p>
      </div>

      {/* ---------- Liste ---------- */}
      <div className="flex items-center gap-4 mb-4">
        <input className="input flex-1" placeholder="Rechercher (email, nom, département…)"
          value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        {filtre !== "tous" && (
          <button className="btn-ghost" onClick={() => setFiltre("tous")}>Tout afficher</button>
        )}
      </div>
      {/* Téléphone : une fiche par prospect, sans défilement horizontal */}
      <div className="lg:hidden space-y-3">
        {visibles.map((p) => (
          <div key={p.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[15px] font-semibold min-w-0 break-words">{p.nom ?? "Sans nom"}</p>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${ETIQUETTES[p.cible ?? "groupe"]?.classe ?? ""}`}>
                {ETIQUETTES[p.cible ?? "groupe"]?.label ?? "Autre"}
              </span>
            </div>
            <p className="text-[14px] text-blanc-dim break-all mt-1">{p.email}</p>
            <div className="flex flex-wrap items-center gap-2 mt-3 text-[13px] text-blanc-dim">
              <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUTS[p.statut]?.classe ?? ""}`}>
                {STATUTS[p.statut]?.label ?? p.statut}
              </span>
              {p.departement && <span>Dépt {p.departement}</span>}
              {p.envoye_le && <span>Envoyé le {new Date(p.envoye_le).toLocaleDateString("fr-FR")}</span>}
              {p.nb_relances ? <span>{p.nb_relances} relance{p.nb_relances > 1 ? "s" : ""}</span> : null}
            </div>
            {p.erreur && <p className="text-[13px] text-blanc-dim break-words mt-2">{p.erreur}</p>}
            <div className="flex gap-2 mt-3">
              {p.statut === "envoye" && (
                <button className="btn-ghost flex-1 disabled:opacity-50" disabled={occupied !== null} onClick={() => demanderRelance(p)}>
                  {occupied === p.id ? "…" : "Relancer"}
                </button>
              )}
              <button className="btn-ghost flex-1" onClick={() => basculerStop(p)}>
                {p.statut === "stop" ? "Réarmer" : "STOP"}
              </button>
            </div>
          </div>
        ))}
        {!visibles.length && (
          <p className="card text-center text-blanc-faint">
            Aucun prospect{filtre !== "tous" || cible !== "toutes" ? " pour ce filtre" : ""}.
          </p>
        )}
      </div>
      <div className="card p-0 overflow-x-auto hidden lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ligne font-mono text-[10.5px] uppercase tracking-wider text-blanc-faint">
              <th className="text-left px-5 py-3">Email</th>
              <th className="text-left px-5 py-3">Nom / Association</th>
              <th className="text-left px-5 py-3">Cible</th>
              <th className="text-left px-5 py-3">Dépt</th>
              <th className="text-left px-5 py-3">Statut</th>
              <th className="text-left px-5 py-3">Envoyé le</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((p) => (
              <tr key={p.id} className="border-b border-ligne/50 last:border-0">
                <td className="px-5 py-2.5 font-mono text-[12.5px]">{p.email}</td>
                <td className="px-5 py-2.5 text-blanc-dim">{p.nom ?? "—"}</td>
                <td className="px-5 py-2.5">
                  <span className={`inline-block rounded-sm px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wide ${ETIQUETTES[p.cible ?? "groupe"]?.classe ?? ""}`}>
                    {ETIQUETTES[p.cible ?? "groupe"]?.label ?? "Autre"}
                  </span>
                </td>
                <td className="px-5 py-2.5 font-mono text-[12.5px]">{p.departement ?? "—"}</td>
                <td className="px-5 py-2.5">
                  <span className={`inline-block rounded-sm px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wide ${STATUTS[p.statut]?.classe ?? ""}`}
                    title={p.erreur ?? undefined}>
                    {STATUTS[p.statut]?.label ?? p.statut}
                  </span>
                </td>
                <td className="px-5 py-2.5 font-mono text-[12px] text-blanc-faint">
                  {p.envoye_le ? new Date(p.envoye_le).toLocaleDateString("fr-FR") : "—"}
                  {p.nb_relances ? (
                    <span className="text-ambre-fort" title={p.relance_le ? `Dernière relance le ${new Date(p.relance_le).toLocaleDateString("fr-FR")}` : undefined}>
                      {" "}· ↻{p.nb_relances}
                    </span>
                  ) : null}
                </td>
                <td className="px-5 py-2.5 text-right whitespace-nowrap">
                  {p.statut === "envoye" && (
                    <button className="btn-ghost text-[12px] py-1 px-2.5 mr-2 disabled:opacity-50"
                      disabled={occupied !== null}
                      onClick={() => demanderRelance(p)}>
                      {occupied === p.id ? "…" : "Relancer"}
                    </button>
                  )}
                  <button className="btn-ghost text-[12px] py-1 px-2.5" onClick={() => basculerStop(p)}>
                    {p.statut === "stop" ? "Réarmer" : "STOP"}
                  </button>
                </td>
              </tr>
            ))}
            {!visibles.length && (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-blanc-faint">
                Aucun prospect{filtre !== "tous" || cible !== "toutes" ? " pour ce filtre" : " — importez votre premier fichier CSV ci-dessus"}.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {visibles.length === 200 && (
        <p className="font-mono text-[10.5px] text-blanc-faint mt-3">Affichage limité aux 200 premières lignes — utilisez la recherche ou les filtres.</p>
      )}

      {/* ---------- Dialogue de confirmation interne ---------- */}
      {dialogue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6"
          onClick={() => setDialogue(null)}>
          <div className="absolute inset-0 bg-asphalte/80 backdrop-blur-sm" />
          <div className="relative card max-w-md w-full border-ligne-strong shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            <p className="eyebrow mb-4">Confirmation</p>
            <h2 className="font-condensed font-bold uppercase text-xl leading-none mb-3">{dialogue.titre}</h2>
            {dialogue.lignes.map((l) => (
              <p key={l} className="text-[14px] text-blanc-dim leading-relaxed mb-2">{l}</p>
            ))}
            <div className="flex justify-end gap-3 mt-6">
              <button className="btn-ghost" onClick={() => setDialogue(null)}>Annuler</button>
              <button className="btn-primary"
                onClick={() => { const a = dialogue.action; setDialogue(null); a(); }}>
                Confirmer →
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
