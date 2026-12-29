import { redirect } from "next/navigation";
import { contexteTransporteur } from "@/lib/pro";
import { createAdminClient } from "@/lib/supabase/admin";
import { FEATURES } from "@/lib/features";
import { FormPublier } from "../actions";

export const metadata = { title: "Confier une mission", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Confier une mission, ou modifier la sienne tant qu'aucun confrère ne l'a reprise (?modifier=id)
export default async function AppProPublier({ searchParams }: { searchParams: Promise<{ modifier?: string }> }) {
  const { modifier } = await searchParams;
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.bourse) redirect("/app/pro");
  if (!modifier) return <FormPublier />;
  const { data: mission } = await createAdminClient().from("missions_confreres").select("*").eq("id", modifier).eq("auteur_id", ctx.user.id).eq("statut", "publiee").maybeSingle();
  if (!mission) redirect("/app/pro/bourse?vue=miennes");
  return <FormPublier mission={mission} />;
}
