"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Ic } from "../ok";

const poster = (corps: object) => fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });

// « Écrire à … » depuis une fiche : ouvre une conversation avec la personne, qui est prévenue par e-mail.
export function Ecrire({ userId, libelle }: { userId: string; libelle: string }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("");
  const [busy, setBusy] = useState(false);
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer() {
    if (!texte.trim()) return;
    setBusy(true); setErreur(null);
    const res = await poster({ action: "nouvelle", user_id: userId, demande_id: null, contenu: texte.trim() });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setErreur(j.error ?? "Le message n'est pas parti."); return; }
    setFait(true); setTexte(""); setOuvert(false); router.refresh();
  }

  if (!ouvert) return (
    <>
      <button type="button" className="btn clair" onClick={() => { setFait(false); setOuvert(true); }}>{libelle}</button>
      {fait && <p className="s c">Message envoyé. La personne est prévenue par e-mail.</p>}
    </>
  );
  return (
    <div className="bloc">
      <label className="champ"><small>{libelle}</small>
        <textarea className="zone-t" rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Votre message" autoFocus />
      </label>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="duo">
        <button type="button" className="btn clair" disabled={busy} onClick={() => setOuvert(false)}>Annuler</button>
        <button type="button" className="btn" disabled={busy || !texte.trim()} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer"}</button>
      </div>
    </div>
  );
}

// Bas d'une conversation du support : répondre, clore ou rouvrir. Les messages reçus sont marqués lus à l'ouverture.
export function Repondre({ convId, ouverte, aLire }: { convId: string; ouverte: boolean; aLire: boolean }) {
  const router = useRouter();
  const [texte, setTexte] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (aLire) poster({ action: "lu", conversation_id: convId }).then(() => router.refresh()).catch(() => {});
    window.scrollTo(0, document.body.scrollHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convId]);

  async function agir(corps: object, vider = false) {
    setBusy(true); setErreur(null);
    const res = await poster({ ...corps, conversation_id: convId });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setErreur(j.error ?? "L'action n'a pas abouti."); return; }
    if (vider) setTexte("");
    router.refresh();
  }

  return (
    <div className="pied">
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="ecrire">
        <textarea value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Votre réponse, envoyée aussi par e-mail" aria-label="Votre réponse" />
        <button type="button" aria-label="Envoyer" disabled={busy || !texte.trim()} onClick={() => agir({ action: "repondre", contenu: texte.trim() }, true)}><Ic n="envoi" /></button>
      </div>
      <button type="button" className="petit c" disabled={busy} onClick={() => agir({ action: ouverte ? "clore" : "rouvrir" })}>{ouverte ? "Clore la conversation" : "Rouvrir la conversation"}</button>
    </div>
  );
}
