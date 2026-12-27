import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FormInformations } from "./form";

export const metadata = { title: "Mes informations", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppInformations() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/app/connexion?vue=connexion&next=/app/compte/informations");
  const { data: p } = await supabase.from("profiles").select("nom, telephone").eq("id", user.id).maybeSingle();
  return <FormInformations id={user.id} email={user.email ?? ""} nom={p?.nom ?? ""} telephone={p?.telephone ?? ""} />;
}
