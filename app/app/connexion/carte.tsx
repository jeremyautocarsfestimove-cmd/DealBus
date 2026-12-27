import { DEPARTEMENTS, VUE_FRANCE } from "@/lib/carte-france";

// Carte de France animée de l'écran de bienvenue (maquette validée, écran 1).
// Les départements couverts sont colorés. Un point par département où un transporteur validé est installé, du nord au sud.
// Tout est dessiné côté serveur ; l'animation est en CSS, et l'état final reste visible si elle est coupée.
type Point = { x: number; y: number; n: number };
const r1 = (n: number) => Math.round(n * 10) / 10;

export function CarteFrance({ couverts, sieges }: { couverts: Set<string>; sieges: Record<string, number> }) {
  const pts: Point[] = DEPARTEMENTS.filter(([id]) => sieges[id]).map(([id, x, y]) => ({ x, y, n: sieges[id] })).sort((a, b) => a.y - b.y);

  // Ordre de clignotement mélangé (tirage stable, pour que le serveur et le téléphone dessinent la même carte)
  const hasard = (id: string) => { let h = 2166136261; for (const c of id + "dealbus") h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
  const rang = new Map(DEPARTEMENTS.filter(([id]) => couverts.has(id)).sort((a, b) => hasard(a[0]) - hasard(b[0])).map(([id], k) => [id, k] as const));

  return (
    <svg className="france" style={{ "--n": rang.size } as React.CSSProperties} viewBox={VUE_FRANCE} role="img" aria-label={`Carte de France : ${couverts.size} départements couverts, ${pts.length} départements où un transporteur est installé`}>
      {/* Les départements desservis s'allument et s'éteignent en orange clair, l'un après l'autre, dans un ordre mélangé */}
      <g>{DEPARTEMENTS.map(([id, , , d]) => <path key={id} className={couverts.has(id) ? "d on" : "d"} style={couverts.has(id) ? ({ "--j": rang.get(id) ?? 0 } as React.CSSProperties) : undefined} d={d} />)}</g>
      <g>
        {pts.map((p, k) => {
          const r = r1(3.4 + Math.min(p.n, 5) * 0.7);
          return (
            <g key={k} className="p" style={{ "--i": k } as React.CSSProperties}>
              <circle className="h" cx={p.x} cy={p.y} r={r1(r + 5)} /><circle cx={p.x} cy={p.y} r={r} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
