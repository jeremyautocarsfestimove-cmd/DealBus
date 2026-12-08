// Département de départ d'une adresse saisie librement.
// Le formulaire ne le connaît que si le client clique une suggestion : s'il tape
// « creil » et valide sans cliquer, la demande part sans département et aucun
// transporteur ne la voit. On le retrouve donc ici à partir du texte.
// BAN (France) + Photon pour écarter les départs à l'étranger, comme lib/itineraire.

const depuisCodePostal = (cp?: string) => {
  if (!cp) return "";
  if (cp.startsWith("20")) return Number(cp) < 20200 ? "2A" : "2B";
  return cp.startsWith("97") || cp.startsWith("98") ? cp.slice(0, 3) : cp.slice(0, 2);
};

export async function departementDepuisAdresse(adresse: string): Promise<string> {
  const q = (adresse ?? "").trim();
  if (q.length < 3) return "";

  const [ban, photon] = await Promise.all([
    fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=1`)
      .then((r) => r.json())
      .then((d) => {
        const p = d.features?.[0]?.properties;
        if (!p) return null;
        const dept = String(p.context ?? "").split(",")[0].trim() || depuisCodePostal(p.postcode);
        return { dept, score: Number(p.score ?? 0) };
      })
      .catch(() => null),
    fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1&lang=fr`)
      .then((r) => r.json())
      .then((d) => {
        const p = d.features?.[0]?.properties;
        return p ? { fr: p.countrycode === "FR", dept: depuisCodePostal(p.postcode) } : null;
      })
      .catch(() => null),
  ]);

  if (photon && !photon.fr && !(ban && ban.score >= 0.7)) return "";   // départ à l'étranger
  if (ban?.dept && ban.score >= 0.5) return ban.dept;                   // adresse ou commune française
  if (photon?.fr && photon.dept) return photon.dept;                    // lieu, monument, gare…
  return "";
}
