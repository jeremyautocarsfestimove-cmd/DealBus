import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Accès à l'administration de l'appli : compte administrateur exigé, sinon retour à l'appli.
// Rend le client de base de données d'administration, à n'utiliser qu'après ce contrôle.
export async function exigerAdmin(chemin = "/app/admin") {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/connexion?vue=connexion&next=${chemin}`);
  const { data: moi } = await supabase.from("profiles").select("role, nom").eq("id", user.id).maybeSingle();
  if (moi?.role !== "admin") redirect("/app");
  return { user, nom: (moi.nom as string | null) ?? "", db: createAdminClient() };
}

export const aTraiter = (m: { statut: string; client_confirmation?: string | null; annulation_demandee_at?: string | null; annulation_decision?: string | null }) =>
  (!!m.annulation_demandee_at && !m.annulation_decision) || m.statut === "litige" || (m.statut === "annulee" && m.client_confirmation !== "bien_annule");

export const ilYA = (iso: string | null | undefined) => {
  if (!iso) return "";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `Il y a ${Math.max(1, min)} min`;
  if (min < 1440) return `Il y a ${Math.round(min / 60)} h`;
  const j = Math.round(min / 1440);
  return j === 1 ? "Hier" : `Il y a ${j} jours`;
};
