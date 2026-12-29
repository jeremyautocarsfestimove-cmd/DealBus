import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur } from "@/lib/pro";
import { Cgv, ContreOffreReglage, Depot, SuppressionPro, Vehicules, Zones } from "../reglages";

export const metadata = { title: "Mon entreprise", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Réglages du transporteur : /app/pro/entreprise/zones, vehicules, depot, cgv, suppression.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProReglage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const ctx = await contexteTransporteur();
  if (!ctx) redirect(`/app/connexion?vue=connexion&next=/app/pro/entreprise/${section}`);
  if (!ctx.transporteur) redirect("/app/pro");
  const { user, transporteur: t } = ctx;
  if (section === "suppression") return <SuppressionPro id={user.id} demandee={t.suppression_demandee_at ?? null} />;
  if (t.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const txt = (v: unknown) => (v == null ? "" : String(v).replace(".", ","));

  if (section === "zones") {
    const { data } = await supabase.from("transporteur_zones").select("departement").eq("transporteur_id", user.id).order("departement", { ascending: true });
    return <Zones id={user.id} zones={((data ?? []) as any[]).map((z) => z.departement)} />;
  }
  if (section === "vehicules") {
    const { data } = await supabase.from("vehicules").select("id, type, marque_modele, places, annee").eq("transporteur_id", user.id).order("created_at", { ascending: true });
    return <Vehicules id={user.id} vehicules={(data ?? []) as any[]} />;
  }
  if (section === "depot") {
    return <Depot id={user.id} initial={{ depot_adresse: t.depot_adresse ?? "", cout_km: txt(t.cout_km), cout_heure: txt(t.cout_heure), cout_nuit: txt(t.cout_nuit), cout_immobilisation: txt(t.cout_immobilisation), marge_pct: txt(t.marge_pct) }} />;
  }
  if (section === "cgv") return <Cgv id={user.id} initial={t.cgv ?? ""} />;
  if (section === "prix") {
    const { data } = await supabase.from("transporteur_reglages").select("contre_offre_auto").eq("transporteur_id", user.id).maybeSingle();
    return <ContreOffreReglage id={user.id} initial={Number((data as any)?.contre_offre_auto ?? 0)} />;
  }
  notFound();
}
