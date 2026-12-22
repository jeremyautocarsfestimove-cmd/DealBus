import { DEPARTEMENTS, VUE_FRANCE } from "@/lib/carte-france";

// Carte de France animée de l'écran de bienvenue (maquette validée, écran 1).
// Les départements couverts sont colorés. Un point par département où un transporteur validé est installé, du nord au sud, puis les liaisons se tracent.
// Tout est dessiné côté serveur ; l'animation est en CSS, et l'état final reste visible si elle est coupée.
type Point = { x: number; y: number; n: number };
const r1 = (n: number) => Math.round(n * 10) / 10;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function CarteFrance({ couverts, sieges }: { couverts: Set<string>; sieges: Record<string, number> }) {
  const pts: Point[] = DEPARTEMENTS.filter(([id]) => sieges[id]).map(([id, x, y]) => ({ x, y, n: sieges[id] })).sort((a, b) => a.y - b.y);

  // Liaisons : le plus court réseau qui relie tous les points, plus les deux voisins proches de chacun
  const cles = new Set<string>();
  const cle = (i: number, j: number) => (i < j ? `${i}-${j}` : `${j}-${i}`);
  if (pts.length > 1) {
    const dans = [0];
    const hors = new Set(pts.map((_, i) => i).slice(1));
    while (hors.size) {
      let best: { i: number; j: number; d: number } | null = null;
      for (const i of dans) for (const j of hors) { const d = dist(pts[i], pts[j]); if (!best || d < best.d) best = { i, j, d }; }
      if (!best) break;
      cles.add(cle(best.i, best.j)); dans.push(best.j); hors.delete(best.j);
    }
    pts.forEach((p, i) => {
      pts.map((q, j) => ({ j, d: dist(p, q) })).filter((o) => o.j !== i && o.d > 14).sort((a, b) => a.d - b.d).slice(0, 2)
        .forEach((o) => { if (o.d < 120) cles.add(cle(i, o.j)); });
    });
  }
  const liens = [...cles].map((k) => k.split("-").map(Number)).map(([i, j]) => ({ a: pts[i], b: pts[j] }))
    .sort((p, q) => Math.min(p.a.y, p.b.y) - Math.min(q.a.y, q.b.y));

  return (
    <svg className="france" viewBox={VUE_FRANCE} role="img" aria-label={`Carte de France : ${couverts.size} départements couverts, ${pts.length} départements où un transporteur est installé`}>
      <g>{DEPARTEMENTS.map(([id, , , d]) => <path key={id} className={couverts.has(id) ? "d on" : "d"} d={d} />)}</g>
      <g>
        {liens.map(({ a, b }, k) => {
          const d = dist(a, b), c = Math.min(d * 0.09, 9);
          const qx = (a.x + b.x) / 2 - ((b.y - a.y) / d) * c, qy = (a.y + b.y) / 2 + ((b.x - a.x) / d) * c;
          return <path key={k} className="l" pathLength={1} style={{ "--i": k } as React.CSSProperties} d={`M${r1(a.x)} ${r1(a.y)}Q${r1(qx)} ${r1(qy)} ${r1(b.x)} ${r1(b.y)}`} />;
        })}
      </g>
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
