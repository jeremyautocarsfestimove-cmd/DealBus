import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MessagerieApp } from "../../../../messagerie";

export const metadata = { title: "Messages", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Conversation du transporteur avec le client d'une demande.
export default async function AppProMessages({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=/app/pro/offre/${id}/messages`);
  const [{ data: d }, { data: mission }] = await Promise.all([
    supabase.from("demandes").select("numero").eq("id", id).maybeSingle(),
    supabase.from("missions").select("id").eq("demande_id", id).eq("transporteur_id", user.id).maybeSingle(),
  ]);
  if (!d) notFound();
  return <MessagerieApp demandeId={id} transporteurId={user.id} role="transporteur" interlocuteur={`Client de la demande n° ${d.numero}`} anonyme={!mission} />;
}
