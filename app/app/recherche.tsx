"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";
import { Ic } from "./ok";

// Recherche de l'accueil client : départ et destination se saisissent ici, la flèche ouvre le formulaire déjà rempli.
export function Recherche() {
  const router = useRouter();
  const [de, setDe] = useState("");
  const [dept, setDept] = useState("");
  const [vers, setVers] = useState("");
  const [manque, setManque] = useState(false);

  function continuer() {
    if (!de.trim() || !vers.trim()) { setManque(true); return; }
    const q = new URLSearchParams({ de: de.trim(), vers: vers.trim() });
    if (dept) q.set("dept", dept);
    router.push(`/app/devis?${q}`);
  }

  return (
    <form className="trajet accueil-t" onSubmit={(e) => { e.preventDefault(); continuer(); }}>
      <div className="champ"><small>Départ</small>
        <AddressInput value={de} placeholder="Ville de départ" onChange={(v) => { setDe(v); setDept(""); setManque(false); }} onSelect={(s) => { setDe(s.label); setDept(s.dept); }} />
      </div>
      <div className="champ"><small>Destination</small>
        <AddressInput value={vers} placeholder="Ville, lieu, adresse" mode="international" onChange={(v) => { setVers(v); setManque(false); }} />
      </div>
      <button type="submit" className="inv aller" aria-label="Continuer vers la demande de devis"><Ic n="fleche" /></button>
      {manque && <p className="erreur" role="alert">Indiquez la ville de départ et la destination.</p>}
    </form>
  );
}
