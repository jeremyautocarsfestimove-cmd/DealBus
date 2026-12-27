import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MessagerieApp } from "../../../messagerie";

export const metadata = { title: "Messages", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Conversation du client avec un transporteur : ?t= identifiant du transporteur (celui d'une offre reçue ou de la mission).
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppMessages({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=/app/demandes/${id}`);
  if (!t) redirect(`/app/demandes/${id}`);
  const [{ data: d }, { data: mission }, { data: offre }] = await Promise.all([
    supabase.from("demandes").select("id").eq("id", id).eq("client_id", user.id).maybeSingle(),
    supabase.from("missions").select("transporteur_id, transporteur:transporteurs(raison_sociale)").eq("demande_id", id).eq("transporteur_id", t).maybeSingle() as any,
    supabase.from("offres").select("id").eq("demande_id", id).eq("transporteur_id", t).maybeSingle(),
  ]);
  if (!d || (!mission && !offre)) notFound();
  const { data: anonyme } = mission ? { data: null } : await supabase.from("transporteurs_anonymes").select("numero_anonyme").eq("id", t).maybeSingle() as any;
  const nom = mission ? (mission.transporteur?.raison_sociale ?? "Votre transporteur") : `Transporteur n° ${anonyme?.numero_anonyme ?? ""}`.trim();
  return <MessagerieApp demandeId={id} transporteurId={t} role="client" interlocuteur={nom} anonyme={!mission} />;
}
