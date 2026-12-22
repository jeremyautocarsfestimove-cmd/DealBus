import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FEATURES } from "@/lib/features";
import { FormInscription } from "./form";

export const metadata = { title: "Inscription transporteur", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Inscription d'un transporteur dans l'appli, en 3 étapes. Le compte est vérifié avant l'accès aux demandes.
export default async function AppProInscription() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: t } = await supabase.from("transporteurs").select("id").eq("id", user.id).maybeSingle();
    if (t) redirect("/app/pro");
  }
  return <div className="plein"><FormInscription connecte={!!user} email={user?.email ?? ""} sansCommission={FEATURES.fraisService} /></div>;
}
