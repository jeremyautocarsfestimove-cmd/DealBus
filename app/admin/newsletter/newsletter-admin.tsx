"use client";

import { useCallback, useEffect, useState } from "react";

type Numero = { id: string; titre: string; prevu: string; sujet: string; restants: number; envoyes: number; dernier: string | null };
type Etat = { installe: boolean; abonnes?: Record<"clients" | "transporteurs" | "attente" | "stop", number>; numeros?: Numero[] };

const jour = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const s = (n: number) => (n > 1 ? "s" : "");

export function NewsletterAdmin() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [email, setEmail] = useState("");
  const [occupe, setOccupe] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [aConfirmer, setAConfirmer] = useState<Numero | null>(null);

  const charger = useCallback(async () => {
    const res = await fetch("/api/admin/newsletter").then((r) => r.json()).catch(() => ({ error: "réseau indisponible" }));
    if (res.ok) setEtat(res); else setMessage(`❌ ${res.error}`);
  }, []);
  useEffect(() => { charger(); }, [charger]);

  async function agir(numero: Numero, action: "test" | "envoyer") {
    setOccupe(numero.id); setMessage(null);
    const res = await fetch("/api/admin/newsletter", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, numero: numero.id, email }),
    }).then((r) => r.json()).catch(() => ({ error: "réseau indisponible, rechargez la page pour voir ce qui est parti" }));
    setOccupe(null);
    if (res.error) setMessage(`❌ ${res.error}`);
    else if (action === "test") setMessage(`Test envoyé à ${email.trim()}.`);
    else setMessage(`${res.envoyes} mail${s(res.envoyes)} envoyé${s(res.envoyes)}${res.erreurs ? `, ${res.erreurs} en erreur` : ""}${res.reste ? `, ${res.reste} à envoyer : relancez l'envoi` : ""}${res.note ? ` (${res.note})` : ""}.`);
    charger();
  }

  const a = etat?.abonnes;
  return (
    <main>
      <h1 className="crm-titre mb-8">Newsletter</h1>
      {message && <p role="status" className="card mb-5 text-sm">{message}</p>}
      {!etat && !message && <p className="text-sm text-blanc-dim">Chargement…</p>}
      {etat && !etat.installe && <p className="card text-sm">Pas encore disponible : la migration 0042 (newsletter) n&apos;est pas appliquée dans Supabase.</p>}

      {a && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {([["Clients", a.clients], ["Transporteurs", a.transporteurs], ["À confirmer", a.attente], ["Désinscrits", a.stop]] as const).map(([l, n]) => (
            <div key={l} className="card"><p className="text-[13px] text-blanc-dim mb-1">{l}</p><p className="crm-kpi-num">{n}</p></div>
          ))}
        </div>
      )}

      {etat?.numeros && (
        <>
          <div className="card mb-5">
            <label className="label" htmlFor="nl-test">Adresse pour les tests</label>
            <input id="nl-test" type="email" className="input max-w-sm" placeholder="votre@adresse.fr" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-4">
            {etat.numeros.map((n) => (
              <section key={n.id} className="card">
                <p className="text-[13px] text-blanc-dim">{n.titre}, prévu {jour(n.prevu)}</p>
                <h2 className="text-lg font-semibold leading-snug mt-1">{n.sujet}</h2>
                <p className="text-sm text-blanc-dim mt-1.5">
                  {n.envoyes ? `Envoyé à ${n.envoyes} abonné${s(n.envoyes)}${n.dernier ? `, ${jour(n.dernier)}` : ""}. ` : ""}
                  {n.restants ? `${n.restants} abonné${s(n.restants)} à servir.` : n.envoyes ? "Tout est parti." : "Aucun abonné."}
                </p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <a className="btn-ghost" href={`/api/admin/newsletter?preview=${n.id}`} target="_blank" rel="noopener">Aperçu</a>
                  <button className="btn-ghost disabled:opacity-50" disabled={occupe !== null || !email.trim()} onClick={() => agir(n, "test")}>M&apos;envoyer un test</button>
                  <button className="btn-primary disabled:opacity-50" disabled={occupe !== null || !n.restants} onClick={() => setAConfirmer(n)}>{occupe === n.id ? "Un instant…" : "Envoyer"}</button>
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {aConfirmer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" onClick={() => setAConfirmer(null)}>
          <div className="absolute inset-0 bg-black/60" />
          <div role="dialog" aria-modal="true" aria-labelledby="nl-titre" className="relative card max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 id="nl-titre" className="text-lg font-semibold mb-2">Envoyer à {aConfirmer.restants} abonné{s(aConfirmer.restants)} ?</h2>
            <p className="text-sm text-blanc-dim leading-relaxed">« {aConfirmer.sujet} » part tout de suite. L&apos;envoi était prévu {jour(aConfirmer.prevu)}. Un mail parti ne peut pas être rappelé.</p>
            <div className="flex justify-end gap-3 mt-6">
              <button className="btn-ghost" onClick={() => setAConfirmer(null)}>Annuler</button>
              <button className="btn-primary" onClick={() => { const n = aConfirmer; setAConfirmer(null); agir(n, "envoyer"); }}>Envoyer</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
