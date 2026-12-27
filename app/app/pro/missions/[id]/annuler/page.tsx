import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FormAnnulation } from "../../../../annulation";

export const metadata = { title: "Annuler la mission", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppProAnnuler({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=/app/pro/missions/${id}`);
  const { data: m } = await supabase.from("missions").select("statut, annulation_demandee_at, annulation_decision").eq("id", id).eq("transporteur_id", user.id).maybeSingle();
  if (!m || m.statut !== "a_venir" || (m.annulation_demandee_at && !m.annulation_decision)) redirect(`/app/pro/missions/${id}`);
  return <FormAnnulation cible="mission" id={id} role="transporteur" retour={`/app/pro/missions/${id}`} />;
}
