import { Ic } from "../../ui";
import { Abonner, GererAbo } from "./actions";

const AVANTAGES = ["Missions à reprendre dans votre secteur", "Publication de vos missions sans limite", "Aucune commission entre confrères", "Sans engagement, résiliable à tout moment"];

// Présentation de l'abonnement à la bourse : pour s'abonner, ou pour gérer un abonnement actif.
export function Presentation({ actif }: { actif: boolean }) {
  return (
    <main className="corps">
      <h1 className="q">La bourse entre confrères</h1>
      <p className="s">Confiez une mission que vous ne pouvez pas assurer, ou reprenez celle d&apos;un confrère vérifié. Les clients ne la voient jamais.</p>
      <section className="bloc fort">
        <div className="ligne"><span className="t">Abonnement mensuel</span>{actif && <span className="pu vert">Actif</span>}</div>
        <span className="px grandp">9,99 € <small>HT par mois</small></span>
        <div className="avantages">{AVANTAGES.map((a) => <div key={a}><Ic n="ok" />{a}</div>)}</div>
      </section>
      {actif ? <GererAbo /> : <Abonner />}
    </main>
  );
}
