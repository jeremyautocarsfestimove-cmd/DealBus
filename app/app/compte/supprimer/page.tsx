import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SupprimerCompte } from "./form";

export const metadata = { title: "Supprimer mon compte", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Suppression du compte depuis l'appli. Un client supprime son compte lui-même ;
// un transporteur est envoyé vers la demande de suppression de sa fiche entreprise.
export default async function AppSupprimerCompte() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/app/connexion?vue=connexion&next=/app/compte/supprimer");
  const { data: profil } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profil?.role === "transporteur") {
    return (
      <main className="corps">
        <h1 className="q">Supprimer mon compte</h1>
        <p className="s">Un compte transporteur porte des missions et des factures. Sa suppression se demande depuis la fiche de l&apos;entreprise, et notre équipe la traite.</p>
        <Link href="/app/pro/entreprise/suppression" className="btn">Ouvrir Mon entreprise</Link>
        <Link href="/app/compte" className="btn clair">Retour</Link>
      </main>
    );
  }
  return <SupprimerCompte />;
}
