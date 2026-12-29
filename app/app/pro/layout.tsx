import { createClient } from "@/lib/supabase/server";
import { CGU_VERSION } from "@/lib/cgu";
import { AccepterCguApp } from "./accepter-cgu";

// Espace transporteur de l'appli : un transporteur validé doit avoir accepté la version courante des CGU
// pour utiliser ses écrans (même règle que sur le site) : une fenêtre s'ouvre par-dessus l'écran et ne se ferme qu'en acceptant. Les CGU elles-mêmes (/app/cgu) et le compte
// (/app/compte, suppression comprise) restent accessibles, ils sont en dehors de cet espace.
export default async function AppProLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <>{children}</>;
  const { data: t } = await supabase.from("transporteurs").select("statut, cgu_version, raison_sociale").eq("id", user.id).maybeSingle();
  if (t && t.statut === "valide" && t.cgu_version !== CGU_VERSION) {
    return <>{children}<AccepterCguApp premiereFois={!t.cgu_version} raisonSociale={t.raison_sociale ?? "votre entreprise"} /></>;
  }
  return <>{children}</>;
}
