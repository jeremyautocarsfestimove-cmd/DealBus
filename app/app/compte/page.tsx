import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FEATURES } from "@/lib/features";
import { abonnementBourse } from "@/lib/abonnement";
import { Deconnexion } from "./deconnexion";
import "../app.css";

export const metadata = { title: "Mon compte", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Écran « Compte » de l'appli, pour le client comme pour le transporteur.
// Il regroupe ce qui n'est pas dans la barre du bas.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppCompte() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/app/compte");

  const [{ data: profil }, { data: t }] = await Promise.all([
    supabase.from("profiles").select("nom, role, email, telephone").eq("id", user.id).maybeSingle(),
    supabase.from("transporteurs").select("raison_sociale, statut").eq("id", user.id).maybeSingle(),
  ]);
  const pro = profil?.role === "transporteur" && !!t;
  const aujourdhui = new Date().toISOString().slice(0, 10);

  let rangs: { href: string; label: string; detail?: string }[];
  if (pro) {
    const [{ count: missions }, { count: factures }, { count: avis }, abo] = await Promise.all([
      supabase.from("missions").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id).eq("statut", "a_venir"),
      supabase.from("factures").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id).eq("statut", "emise"),
      supabase.from("avis").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id),
      FEATURES.bourse ? abonnementBourse(user.id) : Promise.resolve(null),
    ]);
    rangs = [
      { href: "/pro/profil", label: "Mon entreprise", detail: t!.statut === "valide" ? "Vérifiée" : "En attente de validation" },
      { href: "/pro/missions", label: "Missions", detail: missions ? `${missions} à venir` : undefined },
      { href: "/pro/factures", label: "Factures", detail: factures ? `${factures} à régler` : undefined },
      { href: "/pro/avis", label: "Avis clients", detail: avis ? `${avis} avis` : undefined },
      ...(FEATURES.bourse ? [{ href: "/pro/bourse", label: "Bourse entre confrères", detail: abo?.actif ? "Abonnement actif" : "9,99 € HT par mois" }] : []),
      { href: "/compte", label: "E-mail et mot de passe" },
      { href: "/aide", label: "Aide" },
    ];
  } else {
    // Nombre d'alertes en cours : lu avec les droits du client, zéro si la table n'existe pas
    const { count: alertes } = FEATURES.retours
      ? await supabase.from("alertes_retour").select("id", { count: "exact", head: true }).eq("client_id", user.id).eq("active", true).gte("date_fin", aujourdhui)
      : { count: 0 };
    rangs = [
      { href: "/mes-demandes", label: "Mes demandes" },
      ...(FEATURES.retours ? [{ href: "/retours#alerte-titre", label: "Mes alertes", detail: alertes ? `${alertes} en cours` : "Aucune" }] : []),
      { href: "/compte", label: "E-mail et mot de passe" },
      { href: "/aide", label: "Aide" },
    ];
  }

  return (
    <div className="appli">
      <main className="appli-corps">
        <h1 className="appli-titre">{pro ? t!.raison_sociale : (profil?.nom?.trim() || "Mon compte")}</h1>
        <p className="appli-sous">{profil?.email ?? user.email}{profil?.telephone ? ` · ${profil.telephone}` : ""}</p>
        <nav className="appli-carte appli-rangs" aria-label="Mon compte">
          {rangs.map((r) => (
            <Link key={r.href + r.label} href={r.href} className="appli-rang">
              <span>{r.label}</span>
              <small>{r.detail ? `${r.detail} ›` : "›"}</small>
            </Link>
          ))}
        </nav>
        <Deconnexion />
        <Link href="/app?quitter=1" className="appli-sous text-center underline">Revenir au site classique</Link>
      </main>
    </div>
  );
}
