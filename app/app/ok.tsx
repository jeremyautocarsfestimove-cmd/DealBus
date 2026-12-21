// Écran de fin d'étape : rond vert, titre, explication, puis le contenu. Utilisable côté serveur et côté navigateur.
export function EcranOk({ titre, texte, children }: { titre: string; texte: string; children?: React.ReactNode }) {
  return (
    <main className="appli-corps appli-ok">
      <div className="appli-rond"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
      <h1 className="appli-titre">{titre}</h1>
      <p className="appli-sous">{texte}</p>
      {children}
    </main>
  );
}
