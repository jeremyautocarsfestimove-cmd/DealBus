// Retours à vide : prise en charge ou dépose en chemin.
// Le transporteur choisit, à la publication, jusqu'à quelle distance de son trajet il accepte de passer.
export const PERIMETRE_MAX = 50;
export const PERIMETRE_PAS = 5;

export const libellePerimetre = (km: number) => (km > 0 ? `Jusqu'à ${km} km du trajet` : "Trajet direct uniquement");

type Point = [number, number]; // [lon, lat]

// Distance d'un point au tracé, en km, et rang du point le plus proche le long du tracé.
export function ecartAuTrace(trace: Point[], p: Point): { km: number; rang: number } {
  const kx = 111.32 * Math.cos((p[1] * Math.PI) / 180), ky = 110.57;
  const xy = (q: Point) => [(q[0] - p[0]) * kx, (q[1] - p[1]) * ky];
  let mieux = Infinity, rang = 0;
  for (let i = 0; i < trace.length - 1; i++) {
    const [ax, ay] = xy(trace[i]), [bx, by] = xy(trace[i + 1]);
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < mieux) { mieux = d; rang = i + t; }
  }
  return { km: mieux, rang };
}
