import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEPARTEMENTS } from "@/lib/carte-france";
import { pluriel } from "../ui";
import { CarteFrance } from "./carte";
import { EcranConnexion } from "./ecran";

// Bienvenue, connexion, création de compte et mot de passe oublié (maquette validée, écran 1).
export const metadata = { title: "Connexion | DealBus", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Un chemin interne seulement : jamais d'adresse extérieure dans « next »
const sur = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "");

export default async function Connexion({ searchParams }: { searchParams: Promise<{ next?: string; vue?: string }> }) {
  const { next, vue } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect(sur(next) || "/app");

  // Sièges des transporteurs validés (les points de la carte) et départements où ils prennent des groupes en charge (la couverture).
  // Lecture par le client d'administration : seuls des codes de département sortent d'ici, aucune identité.
  const db = createAdminClient();
  const { data } = await db.from("transporteurs").select("departement_siege, zones:transporteur_zones(departement)").eq("statut", "valide");
  const connus = new Set(DEPARTEMENTS.map(([id]) => id));
  const code = (v: string) => { const d = v.trim().toUpperCase().replace(/^(\d)$/, "0$1"); return d === "20" ? ["2A", "2B"] : connus.has(d) ? [d] : []; };
  const sieges: Record<string, number> = {};
  const couverts = new Set<string>();
  // Les comptes de démonstration (siège « 99 ») ne comptent pas dans les chiffres affichés
  const liste = ((data ?? []) as { departement_siege: string | null; zones: { departement: string }[] | null }[]).filter((t) => (t.departement_siege ?? "").trim() !== "99");
  for (const t of liste) {
    const s = code(t.departement_siege ?? "")[0];
    if (s) { sieges[s] = (sieges[s] ?? 0) + 1; couverts.add(s); }
    for (const z of t.zones ?? []) {
      // Une zone mal saisie peut contenir plusieurs codes (« 91/45/28 ») ou « France entière »
      if (/france enti/i.test(z.departement)) { connus.forEach((d) => couverts.add(d)); continue; }
      for (const morceau of z.departement.split(/[^0-9A-Za-z]+/)) code(morceau).forEach((d) => couverts.add(d));
    }
  }
  const nb = couverts.size;

  return (
    <EcranConnexion
      next={sur(next)}
      vueInitiale={vue === "connexion" || vue === "inscription" ? vue : "bienvenue"}
      couverture={liste.length ? pluriel(liste.length, "transporteur") : ""}
      suite={nb >= connus.size ? `dans toute la France, ${(nb > 1 ? `${nb} départements desservis` : `${nb} département desservi`)}` : `dans ${(nb > 1 ? `${nb} départements desservis` : `${nb} département desservi`)}`}
      carte={<CarteFrance couverts={couverts} sieges={sieges} />}
    />
  );
}
