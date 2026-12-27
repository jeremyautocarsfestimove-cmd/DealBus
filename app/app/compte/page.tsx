import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FEATURES } from "@/lib/features";
import { abonnementBourse } from "@/lib/abonnement";
import { initiales } from "@/lib/pro";
import { ORGANISMES } from "@/lib/assistant-demande";
import { Deconnexion } from "./deconnexion";
import { VerrouBiometrique } from "./verrou";
import { Notifs } from "../notifs";
import { Rang } from "../ui";

export const metadata = { title: "Mon compte", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Ligne = { href: string; icone: string; titre: string; detail?: string };

// Écran « Compte » de l'appli (maquettes validées : écran 6 côté client, onglet Compte côté transporteur).
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppCompte() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/app/connexion?vue=connexion&next=/app/compte");

  const [{ data: profil }, { data: t }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle() as any,
    supabase.from("transporteurs").select("raison_sociale, statut, departement_siege").eq("id", user.id).maybeSingle(),
  ]);
  const pro = profil?.role === "transporteur" && !!t;
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const nom = pro ? t!.raison_sociale : (profil?.nom?.trim() || "Mon compte");
  let sous = profil?.email ?? user.email ?? "";
  let groupes: Ligne[][];

  if (pro) {
    const [{ count: missions }, { count: factures }, { count: avis }, { count: zones }, { count: vehicules }, abo] = await Promise.all([
      supabase.from("missions").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id).eq("statut", "a_venir"),
      supabase.from("factures").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id).eq("statut", "emise"),
      supabase.from("avis").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id),
      supabase.from("transporteur_zones").select("departement", { count: "exact", head: true }).eq("transporteur_id", user.id),
      supabase.from("vehicules").select("id", { count: "exact", head: true }).eq("transporteur_id", user.id),
      FEATURES.bourse ? abonnementBourse(user.id) : Promise.resolve(null),
    ]);
    sous = `${t!.statut === "valide" ? "Entreprise vérifiée" : "En attente de validation"}${t!.departement_siege ? ` · ${String(t!.departement_siege).trim()}` : ""}`;
    groupes = [
      [
        { href: "/app/pro/entreprise", icone: "compte", titre: "Mon entreprise", detail: t!.statut === "valide" ? "Vérifiée" : "À compléter" },
        { href: "/app/pro/entreprise/zones", icone: "liste", titre: "Mes zones", detail: zones ? `${zones} départements` : "À indiquer" },
        { href: "/app/pro/entreprise/vehicules", icone: "bus", titre: "Mes véhicules", detail: vehicules ? `${vehicules}` : "À ajouter" },
      ],
      [
        { href: "/app/pro/missions", icone: "liste", titre: "Planning", detail: missions ? `${missions} à venir` : "" },
        { href: "/app/pro/factures", icone: "doc", titre: "Factures", detail: factures ? `${factures} à régler` : "À jour" },
        { href: "/app/pro/avis", icone: "etoile", titre: "Avis clients", detail: avis ? `${avis}` : "" },
        ...(FEATURES.bourse ? [{ href: "/app/pro/bourse/abonnement", icone: "confreres", titre: "Abonnement confrères", detail: abo?.actif ? "Actif" : "9,99 € HT par mois" }] : []),
      ],
      [
        { href: "/app/compte/informations", icone: "cadenas", titre: "Coordonnées et mot de passe" },
        { href: "/app/cgu", icone: "doc", titre: "CGU et confidentialité" },
      ],
    ];
  } else {
    const [{ count: demandes }, { count: alertes }] = await Promise.all([
      supabase.from("demandes").select("id", { count: "exact", head: true }).eq("client_id", user.id).eq("statut", "ouverte").gte("date_aller", aujourdhui),
      FEATURES.retours
        ? supabase.from("alertes_retour").select("id", { count: "exact", head: true }).eq("client_id", user.id).eq("active", true).gte("date_fin", aujourdhui)
        : Promise.resolve({ count: 0 }),
    ]);
    const organisme = ORGANISMES.find((o) => o.id === profil?.organisme)?.label;
    if (organisme) sous = organisme.replace(/^Une? /, "").replace(/^./, (c: string) => c.toUpperCase());
    groupes = [
      [{ href: "/app/compte/informations", icone: "compte", titre: "Mes informations", detail: "Nom, téléphone" }],
      [
        { href: "/app/demandes", icone: "liste", titre: "Mes demandes", detail: demandes ? `${demandes} en cours` : "" },
        ...(FEATURES.retours ? [{ href: "/app/alerte", icone: "cloche", titre: "Mes alertes", detail: alertes ? `${alertes} active${alertes > 1 ? "s" : ""}` : "Aucune" }] : []),
      ],
      [
        { href: "/app/compte/informations", icone: "cadenas", titre: "Mot de passe" },
        { href: "/app/cgu", icone: "doc", titre: "CGU et confidentialité" },
      ],
    ];
  }

  return (
    <>
      <div className="profil"><span className="av">{initiales(nom)}</span><span><b>{nom}</b><span>{pro && t!.statut === "valide" && <svg className="badge-v" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.4 1.9 3-.3 1 2.9 2.6 1.6-.9 2.9.9 2.9-2.6 1.6-1 2.9-3-.3-2.4 1.9-2.4-1.9-3 .3-1-2.9L3 14.4l.9-2.9L3 8.6l2.6-1.6 1-2.9 3 .3z" fill="#1D9BF0" /><path d="M8.3 12.2l2.5 2.5 4.9-5.1" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}{sous}</span></span></div>
      <main className="corps">
        {groupes.map((g, i) => (
          <nav key={i} className="groupe" aria-label="Mon compte">
            {g.map((l) => <Link key={l.titre} href={l.href} className="rang"><Rang icone={l.icone} titre={l.titre} detail={l.detail} /></Link>)}
          </nav>
        ))}
        <Notifs />
        <VerrouBiometrique />
        <Deconnexion />
        <Link href="/app/compte/supprimer" className="petit">Supprimer mon compte</Link>
      </main>
    </>
  );
}
