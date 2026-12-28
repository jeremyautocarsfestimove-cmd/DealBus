"use client";

import { useState } from "react";
import Link from "next/link";

const TITRE = "h-display text-[clamp(2rem,5vw,3rem)] leading-[1.05] mb-5";

export function Confirmation({ requete }: { requete: string | null }) {
  const [etat, setEtat] = useState<"attente" | "envoi" | "fait" | "expire" | "erreur">(requete ? "attente" : "expire");

  async function confirmer() {
    setEtat("envoi");
    const statut = await fetch(`/api/newsletter/confirmer?${requete}`, { method: "POST" }).then((r) => r.status).catch(() => 0);
    setEtat(statut === 200 ? "fait" : statut === 400 || statut === 410 ? "expire" : "erreur");
  }

  if (etat === "fait") return (
    <>
      <h1 className={TITRE}>Vous êtes inscrit.</h1>
      <p className="text-blanc-dim leading-relaxed mb-7">Vous recevrez le prochain numéro dans votre boîte mail.</p>
      <Link href="/" className="btn-primary">Aller sur DealBus</Link>
    </>
  );
  if (etat === "expire") return (
    <>
      <h1 className={TITRE}>Ce lien n&apos;est plus valable.</h1>
      <p className="text-blanc-dim leading-relaxed mb-7">Saisissez de nouveau votre adresse pour recevoir un nouveau lien.</p>
      <Link href="/newsletter" className="btn-primary">M&apos;inscrire</Link>
    </>
  );
  return (
    <>
      <h1 className={TITRE}>Recevoir la newsletter ?</h1>
      <p className="text-blanc-dim leading-relaxed mb-7">Un mail par mois. Vous pourrez vous désinscrire en un clic.</p>
      <button className="btn-primary disabled:opacity-50" disabled={etat === "envoi"} onClick={confirmer}>{etat === "envoi" ? "Un instant…" : "Confirmer mon inscription"}</button>
      {etat === "erreur" && <p role="alert" className="text-sm text-blanc-dim mt-5">La confirmation n&apos;a pas abouti. Réessayez dans un instant.</p>}
    </>
  );
}
