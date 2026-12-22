"use client";

import { Ic } from "./ok";

// Liste déroulante des maquettes : le champ, puis les choix qui s'ouvrent en dessous.
export function Liste({ titre, valeur, vide, ouverte, basculer, children }: { titre: string; valeur: string; vide: string; ouverte: boolean; basculer: () => void; children: React.ReactNode }) {
  return (
    <>
      <button type="button" className={`champ liste${ouverte ? " ouverte" : ""}`} aria-expanded={ouverte} onClick={basculer}>
        <small>{titre}</small>{valeur ? <b>{valeur}</b> : <em>{vide}</em>}<Ic n="bas" className="chv" />
      </button>
      {ouverte && <div className="options" role="listbox" aria-label={titre}>{children}</div>}
    </>
  );
}
export function Option({ on, children, choisir }: { on: boolean; children: React.ReactNode; choisir: () => void }) {
  return <button type="button" role="option" aria-selected={on} className={on ? "on" : ""} onClick={choisir}>{children}{on && <Ic n="ok" />}</button>;
}
