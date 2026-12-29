import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur } from "@/lib/pro";
import { Rang, pluriel } from "../../ui";
import { FormEntreprise } from "./form";

export const metadata = { title: "Mon entreprise", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Mon entreprise » du transporteur (maquette validée) : la fiche, puis les documents et les réglages.
export default async function AppProEntreprise() {
  const ctx = await contexteTransporteur();
  if (!ctx) redirect("/app/connexion?vue=connexion&next=/app/pro/entreprise");
  if (!ctx.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const { user, transporteur: t } = ctx;
  const supabase = await createClient();
  const [{ data: profil }, { count: vehicules }, { count: zones }, { data: reglage }] = await Promise.all([
    supabase.from("profiles").select("nom, telephone, email").eq("id", user.id).maybeSingle(),
    supabase.from("vehicules").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id),
    supabase.from("transporteur_zones").select("departement", { count: "exact", head: true }).eq("transporteur_id", user.id),
    supabase.from("transporteur_reglages").select("contre_offre_auto").eq("transporteur_id", user.id).maybeSingle(),
  ]);
  const auto = Number((reglage as { contre_offre_auto?: number } | null)?.contre_offre_auto ?? 0);
  const site = (section: string) => `/app/pro/entreprise/${section}`;

  return (
    <FormEntreprise id={user.id} initial={{
      raison_sociale: t.raison_sociale ?? "", siren: t.siren ?? "", departement_siege: String(t.departement_siege ?? "").trim(),
      nom: profil?.nom ?? "", email: profil?.email ?? "", telephone: profil?.telephone ?? "",
    }}>
      <p className="lab">Documents</p>
      <div className="groupe">
        <div className="rang"><Rang icone="doc" titre="Licence de transport" detail="Vérifiée" /></div>
        <div className="rang"><Rang icone="doc" titre="Assurance RC Pro" detail="Vérifiée" /></div>
        <Link href={site("cgv")} className="rang"><Rang icone="doc" titre="CGV" detail={t.cgv ? "Modifier" : "Ajouter"} /></Link>
      </div>
      <p className="lab">Réglages</p>
      <div className="groupe">
        <Link href={site("zones")} className="rang"><Rang icone="liste" titre="Mes zones" detail={pluriel(zones ?? 0, "département")} /></Link>
        <Link href={site("vehicules")} className="rang"><Rang icone="bus" titre="Mes véhicules" detail={pluriel(vehicules ?? 0, "véhicule")} /></Link>
        <Link href={site("depot")} className="rang"><Rang icone="retour" titre="Mon dépôt et mes tarifs" /></Link>
        <Link href={site("prix")} className="rang"><Rang icone="prix" titre="Prix proposé par le client" detail={auto ? `Jusqu'à ${auto} % d'office` : "Je valide"} /></Link>
      </div>
      <Link href={site("suppression")} className="petit">Supprimer mon compte</Link>
    </FormEntreprise>
  );
}
