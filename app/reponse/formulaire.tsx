"use client";

import { useState } from "react";

type Reponse = "choisir" | "trop_cher" | "attend_accord" | "trouve_ailleurs";
const CHOIX: { id: Reponse; titre: string; aide: string }[] = [
  { id: "choisir", titre: "Je veux choisir une offre", aide: "Comparer les offres et réserver" },
  { id: "trop_cher", titre: "C'est trop cher pour nous", aide: "Indiquer votre budget" },
  { id: "attend_accord", titre: "J'attends un accord", aide: "Choisir la date de notre rappel" },
  { id: "trouve_ailleurs", titre: "J'ai trouvé ailleurs", aide: "Clore la demande" },
];
const euros = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €`;
const enClair = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const plus = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const champ = "w-full rounded-xl border-2 border-[#D8DCE1] bg-white px-4 py-3.5 text-[16px] focus:outline-none focus:border-[#12151B]";
const bouton = "block w-full text-center rounded-xl bg-[#E8A63D] px-5 py-4 text-[16px] font-bold disabled:opacity-50";

export function Formulaire({ demande, cle, depart, apercu, aujourdhui, offres }: {
  demande: { id: string; numero: number; depart: string; arrivee: string; date: string };
  cle: string; depart: Reponse | null; apercu: boolean; aujourdhui: string;
  offres: { n: number; min: number | null; max: number | null };
}) {
  const [choix, setChoix] = useState<Reponse | null>(depart);
  const [budget, setBudget] = useState("");
  const [rappel, setRappel] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState<{ dansLeBudget: boolean; prixMin: number | null } | null>(null);

  const mesOffres = `/mes-demandes/${demande.id}`;
  const demain = plus(aujourdhui, 1);
  const veille = plus(demande.date, -1);
  const rapides = [{ n: 7, l: "Dans 1 semaine" }, { n: 14, l: "Dans 2 semaines" }, { n: 30, l: "Dans 1 mois" }]
    .map((x) => ({ ...x, d: plus(aujourdhui, x.n) })).filter((x) => x.d <= veille);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true); setErreur(null);
    const res = await fetch("/api/reponse", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ d: demande.id, k: cle, reponse: choix, budget: budget.replace(/[^\d]/g, ""), rappel_le: rappel, commentaire, apercu }),
    }).catch(() => null);
    const j = await res?.json().catch(() => ({}));
    setEnvoi(false);
    if (!res?.ok) { setErreur(j?.error ?? "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez."); return; }
    setFait({ dansLeBudget: !!j.dansLeBudget, prixMin: j.prixMin ?? null });
    window.scrollTo({ top: 0 });
  }

  const bandeau = apercu && (
    <p className="rounded-xl bg-[#E8EEFF] text-[#3451B2] px-4 py-3 text-[14px] font-semibold mb-4">Aperçu : rien n&apos;est enregistré et personne n&apos;est prévenu.</p>
  );

  if (fait) {
    return (
      <>
        {bandeau}
        <div className="bg-white rounded-2xl p-6" role="status">
          <h1 className="text-2xl font-bold mb-3">
            {fait.dansLeBudget ? "Une offre est déjà dans votre budget." : "Merci, c'est noté."}
          </h1>
          <p className="text-[16px] leading-relaxed text-[#4A5060] mb-5">
            {choix === "trop_cher" && (fait.dansLeBudget
              ? `La moins chère est à ${euros(fait.prixMin ?? 0)}. Vous pouvez la consulter et poser vos questions à l'autocariste.`
              : "Nous transmettons votre budget aux autocaristes de votre secteur qui n'ont pas encore répondu. Si l'un d'eux peut s'en approcher, vous recevrez son offre par mail.")}
            {choix === "attend_accord" && `Nous revenons vers vous le ${enClair(rappel)}. D'ici là, vos offres restent dans votre espace. Pensez à vérifier leur durée de validité.`}
            {choix === "trouve_ailleurs" && "Nous allons clore votre demande et prévenir les autocaristes. Bon voyage à votre groupe."}
          </p>
          {choix !== "trouve_ailleurs" && <a href={mesOffres} className={bouton}>Voir mes offres</a>}
        </div>
      </>
    );
  }

  return (
    <>
      {bandeau}
      <h1 className="text-[28px] leading-tight font-bold mb-2">Où en êtes-vous ?</h1>
      <p className="text-[16px] font-semibold">{demande.depart} → {demande.arrivee}</p>
      <p className="text-[15px] text-[#4A5060] mb-5">
        {enClair(demande.date)}{offres.n > 0 && offres.min !== null && offres.max !== null
          ? ` · ${offres.n} offre${offres.n > 1 ? "s" : ""}, ${offres.min === offres.max ? euros(offres.min) : `de ${euros(offres.min)} à ${euros(offres.max)}`}` : ""}
      </p>

      <form onSubmit={envoyer} className="space-y-3">
        {CHOIX.map((c) => {
          const actif = choix === c.id;
          return (
            <div key={c.id} className={`bg-white rounded-2xl border-2 ${actif ? "border-[#E8A63D]" : "border-transparent"}`}>
              <button type="button" aria-expanded={actif} onClick={() => { setChoix(c.id); setErreur(null); }} className="w-full text-left px-5 py-4 flex items-center gap-3.5">
                <span aria-hidden="true" className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center ${actif ? "border-[#E8A63D]" : "border-[#B9BEC7]"}`}>
                  {actif && <span className="w-3 h-3 rounded-full bg-[#E8A63D]" />}
                </span>
                <span><span className="block text-[17px] font-bold">{c.titre}</span><span className="block text-[14px] text-[#5A6170]">{c.aide}</span></span>
              </button>

              {actif && (
                <div className="px-5 pb-5 space-y-4">
                  {c.id === "choisir" && <a href={mesOffres} className={bouton}>Voir mes offres</a>}

                  {c.id === "trop_cher" && (
                    <div>
                      <label htmlFor="budget" className="block text-[15px] font-semibold mb-1.5">Quel est votre budget pour le car, TTC ?</label>
                      <div className="relative">
                        <input id="budget" className={`${champ} pr-10`} inputMode="numeric" autoComplete="off" placeholder="1500" value={budget} onChange={(e) => setBudget(e.target.value)} />
                        <span aria-hidden="true" className="absolute right-4 top-1/2 -translate-y-1/2 text-[16px] text-[#5A6170]">€</span>
                      </div>
                    </div>
                  )}

                  {c.id === "attend_accord" && (
                    <div>
                      <label htmlFor="rappel" className="block text-[15px] font-semibold mb-1.5">Quand pouvons-nous revenir vers vous ?</label>
                      {rapides.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-2.5">
                          {rapides.map((x) => (
                            <button key={x.n} type="button" aria-pressed={rappel === x.d} onClick={() => setRappel(x.d)}
                              className={`rounded-full px-4 py-2.5 text-[14px] font-semibold border-2 ${rappel === x.d ? "bg-[#12151B] text-white border-[#12151B]" : "bg-white border-[#D8DCE1]"}`}>{x.l}</button>
                          ))}
                        </div>
                      )}
                      <input id="rappel" type="date" className={champ} min={demain} max={veille} value={rappel} onChange={(e) => setRappel(e.target.value)} />
                    </div>
                  )}

                  {(c.id === "trop_cher" || c.id === "trouve_ailleurs") && (
                    <div>
                      <label htmlFor="commentaire" className="block text-[15px] font-semibold mb-1.5">
                        {c.id === "trouve_ailleurs" ? "Qu'est-ce qui a fait la différence ? (facultatif, transmis aux autocaristes)" : "Une précision ? (facultatif)"}
                      </label>
                      <textarea id="commentaire" className={`${champ} min-h-[84px]`} maxLength={500} value={commentaire} onChange={(e) => setCommentaire(e.target.value)}
                        placeholder={c.id === "trouve_ailleurs" ? "Le prix, le délai, un transporteur que vous connaissiez…" : "Horaires souples, date modifiable…"} />
                    </div>
                  )}

                  {erreur && <p role="alert" className="text-[15px] font-semibold text-[#B42318]">{erreur}</p>}
                  {c.id !== "choisir" && (
                    <button type="submit" className={bouton} disabled={envoi || (c.id === "trop_cher" && !budget.trim()) || (c.id === "attend_accord" && !rappel)}>
                      {envoi ? "Envoi…" : c.id === "trouve_ailleurs" ? "Clore ma demande" : "Envoyer ma réponse"}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </form>
    </>
  );
}
