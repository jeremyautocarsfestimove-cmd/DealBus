import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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

  // Départements où un transporteur validé a son siège (lecture publique des transporteurs validés)
  const { data } = await supabase.from("transporteurs").select("departement_siege").eq("statut", "valide");
  const couverts: Record<string, number> = {};
  for (const t of (data ?? []) as { departement_siege: string | null }[]) {
    let d = (t.departement_siege ?? "").trim().toUpperCase();
    if (d === "20") d = "2A";
    if (/^(\d{2}|2A|2B)$/.test(d)) couverts[d] = (couverts[d] ?? 0) + 1;
  }
  const nb = Object.keys(couverts).length;

  return (
    <EcranConnexion
      next={sur(next)}
      vueInitiale={vue === "connexion" || vue === "inscription" ? vue : "bienvenue"}
      couverture={nb ? pluriel(nb, "département") : ""}
      carte={<CarteFrance couverts={couverts} />}
    />
  );
}
