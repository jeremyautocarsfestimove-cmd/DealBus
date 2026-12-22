// Lecture d'une saisie de départements (« 76, 27, 2A »), partagée par les formulaires du site et de l'appli.
// Rend les codes valides, dédoublonnés, et à part ce qui n'a pas été compris : rien n'est écarté en silence.
// Codes acceptés : 01 à 95, 2A, 2B, 971 à 976. L'ancien code 20 de la Corse devient 2A et 2B.
export function departementValide(d: string): boolean {
  if (/^2[AB]$/.test(d) || /^97[1-6]$/.test(d)) return true;
  return /^\d{2}$/.test(d) && Number(d) >= 1 && Number(d) <= 95 && d !== "20";
}

export function lireZones(saisie: string): { zones: string[]; invalides: string[] } {
  const zones = new Set<string>();
  const invalides: string[] = [];
  for (const brut of saisie.split(/[,\s;/|]+/)) {
    const m = brut.trim().toUpperCase();
    if (!m) continue;
    const d = /^\d$/.test(m) ? `0${m}` : m;
    if (d === "20") { zones.add("2A"); zones.add("2B"); }
    else if (departementValide(d)) zones.add(d);
    else invalides.push(brut.trim());
  }
  return { zones: [...zones], invalides };
}

export const messageZonesInvalides = (invalides: string[]) =>
  `Département non reconnu : ${invalides.join(", ")}. Saisissez des numéros séparés par des virgules, par exemple 76, 27, 2A.`;
