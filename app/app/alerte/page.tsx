import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FEATURES } from "@/lib/features";
import { FormAlerte, type AlerteApp } from "./form";

export const metadata = { title: "Alerte retour à vide", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Nouvelle alerte » de l'appli : créer une alerte, voir et supprimer celles en cours.
export default async function AppAlerte() {
  if (!FEATURES.retours) redirect("/app");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/app/connexion?vue=connexion&next=/app/alerte");
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const { data } = await supabase.from("alertes_retour").select("id, depart_ville, arrivee_ville, date_debut, date_fin, passagers")
    .eq("client_id", user.id).eq("active", true).gte("date_fin", aujourdhui).order("date_debut", { ascending: true });
  return <FormAlerte alertes={(data ?? []) as AlerteApp[]} />;
}
