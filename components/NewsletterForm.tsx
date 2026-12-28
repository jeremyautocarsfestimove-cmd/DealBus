"use client";

import { useState } from "react";

// Inscription à la newsletter clients (pied de page et page /newsletter).
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [site, setSite] = useState("");
  const [etat, setEtat] = useState<"attente" | "envoi" | "fait">("attente");
  const [erreur, setErreur] = useState<string | null>(null);

  async function inscrire(e: React.FormEvent) {
    e.preventDefault();
    setEtat("envoi"); setErreur(null);
    const res = await fetch("/api/newsletter", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, site }),
    }).then((r) => r.json()).catch(() => ({ error: "Connexion impossible. Réessayez." }));
    if (res.ok) { setEtat("fait"); return; }
    setErreur(res.error ?? "L'inscription n'a pas abouti. Réessayez."); setEtat("attente");
  }

  if (etat === "fait") {
    return <p role="status" className="text-[15px] leading-relaxed">Regardez votre boîte mail : un clic sur le bouton du message et vous êtes inscrit.</p>;
  }
  return (
    <form onSubmit={inscrire}>
      <div className="flex flex-col sm:flex-row gap-3">
        <input type="email" required maxLength={200} autoComplete="email" aria-label="Votre adresse e-mail" placeholder="votre@adresse.fr"
          className="input !text-base sm:flex-1 min-w-0" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn-primary shrink-0 justify-center disabled:opacity-50" disabled={etat === "envoi"}>{etat === "envoi" ? "Un instant…" : "M'inscrire"}</button>
      </div>
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={site} onChange={(e) => setSite(e.target.value)} />
      <p role={erreur ? "alert" : undefined} className="text-[13px] text-blanc-dim mt-2.5">{erreur ?? "Un mail par mois. Désinscription en un clic."}</p>
    </form>
  );
}
