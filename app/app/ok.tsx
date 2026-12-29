// Petites briques visuelles de l'appli, utilisables côté serveur comme côté navigateur.
const TRACES: Record<string, React.ReactNode> = {
  ok: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  gauche: <path d="M15 5l-7 7 7 7" />,
  croix: <path d="M6 6l12 12M18 6L6 18" />,
  inverse: <path d="M8 4v15M4 15l4 4 4-4M16 20V5M12 9l4-4 4 4" />,
  oeil: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="2.6" /></>,
  bouclier: <><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.500-7-4.500-7-9V6z" /><path d="M9 12l2.200 2.200L15 10.500" /></>,
  prix: <><path d="M4 5h8l8 8-7 7-9-9z" /><circle cx="8.5" cy="9.5" r="1.200" /></>,
  fleche: <path d="M4 12h16M14 6l6 6-6 6" />,
  droite: <path d="M9 5l7 7-7 7" />,
  bas: <path d="M5 9l7 7 7-7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  cloche: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" />,
  corbeille: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />,
  retour: <><path d="M20 8H8a4 4 0 0 0 0 8h8" /><path d="M13 13l3 3-3 3" /></>,
  liste: <path d="M5 6h14M5 12h14M5 18h9" />,
  compte: <><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5" /></>,
  doc: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />,
  cadenas: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  aide: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17v.1" /></>,
  etoile: <path d="M12 4l2.5 5.2 5.5.7-4 3.9 1 5.6-5-2.800-5 2.800 1-5.6-4-3.9 5.5-.7z" />,
  confreres: <><circle cx="8" cy="9" r="3" /><circle cx="17" cy="9" r="3" /><path d="M2 19c1-3 3.5-4 6-4s5 1 6 4M14 15.5c3-1 6.5 0 8 3.5" /></>,
  envoi: <path d="M4 12l16-7-6 15-3-6z" />,
  bus: <><rect x="4" y="4" width="16" height="13" rx="3" /><path d="M4 11h16M8 20v-3M16 20v-3" /></>,
};
export type NomIcone = keyof typeof TRACES;

export function Ic({ n, className = "" }: { n: string; className?: string }) {
  return <svg className={`i ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true">{TRACES[n]}</svg>;
}

// Écran de fin d'étape : rond vert, titre, explication, puis le contenu.
export function EcranOk({ titre, texte, children }: { titre: string; texte: string; children?: React.ReactNode }) {
  return (
    <main className="corps fin">
      <div className="rond"><Ic n="ok" /></div>
      <h1 className="q">{titre}</h1>
      <p className="s">{texte}</p>
      {children}
    </main>
  );
}

// Suivi d'une demande en quatre étapes. etape : 0 envoyée, 1 offres reçues, 2 réservée, 3 voyage.
export function Suivi({ etape }: { etape: number }) {
  return (
    <div className="suivi">
      {["Envoyée", "Offres", "Réservée", "Voyage"].map((t, i) => (
        <span key={t} className={i < etape ? "f" : i === etape ? "c" : ""}><i />{t}</span>
      ))}
    </div>
  );
}

// Une ligne de menu : icône, libellé, détail, chevron.
export function Rang({ icone, titre, detail }: { icone: string; titre: string; detail?: string }) {
  return (
    <>
      <span className="ic"><Ic n={icone} /></span>
      <b>{titre}</b>
      <small>{detail ?? ""}</small>
      <Ic n="droite" className="ch" />
    </>
  );
}
