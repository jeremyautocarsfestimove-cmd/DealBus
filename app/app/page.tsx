import Link from "next/link";
import { Logo } from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import { ville } from "@/lib/pro";
import { ActiverModeApp } from "./activer";
import "./app.css";

// Accueil de l'appli DealBus : point d'entrée de la coque App Store / Google Play.
// Active le mode appli (barre de menu flottante) et affiche l'accueil du client :
// retours à vide en premier, demande en cours, puis demande de devis.
// Un transporteur est envoyé vers son espace. /app?quitter=1 revient au site normal.
export const metadata = { title: "DealBus, l'appli", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const jour = (d: string) => new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAccueil() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [{ data: profil }, { data: retours }, { data: demandes }] = await Promise.all([
    user ? supabase.from("profiles").select("nom, role").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null as any }),
    FEATURES.retours
      ? supabase.from("retours_vide").select("id, depart_adresse, arrivee_adresse, date_dispo, places, prix_fixe")
          .in("statut", ["publie", "demande_recue"]).gte("date_dispo", aujourdhui).order("date_dispo", { ascending: true }).limit(2)
      : Promise.resolve({ data: [] as any[] }),
    user
      ? supabase.from("demandes").select("id, depart_adresse, arrivee_adresse, date_aller, passagers").eq("client_id", user.id).eq("statut", "ouverte")
          .gte("date_aller", aujourdhui).order("created_at", { ascending: false }).limit(1)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const demande = ((demandes ?? []) as any[])[0] ?? null;
  let nbOffres = 0;
  if (demande) {
    const { count } = await supabase.from("offres").select("id", { count: "exact", head: true }).eq("demande_id", demande.id);
    nbOffres = count ?? 0;
  }
  const prenom = (profil?.nom ?? "").trim().split(/\s+/)[0] ?? "";
  const prix = (p: number) => (FEATURES.fraisService ? euros(calculFrais(Number(p)).total) : `${Number(p).toLocaleString("fr-FR")} €`);
  const liste = (retours ?? []) as any[];

  return (
    <div className="appli">
      <ActiverModeApp role={profil?.role ?? null} />
      <header className="appli-barre">
        <span className="marque"><Logo /></span>
        <span className="bonjour">{user ? (prenom ? `Bonjour ${prenom}` : "Bonjour") : <Link href="/login?next=/app" className="underline">Se connecter</Link>}</span>
      </header>

      <main className="appli-corps">
        {FEATURES.retours && (
          <section className="appli-carte sombre">
            <span className="appli-puce">Retours à vide</span>
            <h1 className="appli-titre">Des autocars à prix réduit</h1>
            <p className="appli-sous">Un autocar qui rentre à vide coûte moins cher. Prix fixe pour le véhicule entier.</p>
            {liste.map((r) => (
              <Link key={r.id} href="/retours" className="appli-mini">
                <span><b>{ville(r.depart_adresse)} → {ville(r.arrivee_adresse)}</b><span className="appli-sous">{jour(r.date_dispo)} · {r.places} places</span></span>
                <span className="appli-prix">{prix(r.prix_fixe)}</span>
              </Link>
            ))}
            {!liste.length && <p className="appli-sous">Aucun trajet publié pour le moment. Créez une alerte pour être prévenu du prochain.</p>}
            <Link href="/retours" className="appli-btn">{liste.length ? "Voir tous les trajets" : "Créer une alerte"}</Link>
            {liste.length > 0 && <Link href="/retours#alerte-titre" className="appli-lien">M&apos;alerter quand un autocar passe par chez moi</Link>}
          </section>
        )}

        {demande && (
          <section className={`appli-carte ${nbOffres ? "neuve" : ""}`}>
            <div className="appli-ligne">
              <span className="appli-puce">{nbOffres ? `${nbOffres} offre${nbOffres > 1 ? "s" : ""} reçue${nbOffres > 1 ? "s" : ""}` : "En attente d'offres"}</span>
            </div>
            <p className="appli-trajet">{ville(demande.depart_adresse)}<i>→</i>{ville(demande.arrivee_adresse)}</p>
            <p className="appli-sous">{jour(demande.date_aller)} · {demande.passagers} passagers</p>
            <Link href={`/mes-demandes/${demande.id}`} className="appli-btn">{nbOffres ? "Comparer les offres" : "Voir ma demande"}</Link>
          </section>
        )}

        <section className="appli-carte">
          <p className="appli-trajet">{FEATURES.retours ? "Pas de trajet à votre date ?" : "Où part votre groupe ?"}</p>
          <p className="appli-sous">Décrivez votre voyage, les transporteurs de votre région vous envoient leur prix.</p>
          <Link href="/demande" className="appli-btn clair">Demander un devis</Link>
        </section>

        {!user && (
          <section className="appli-carte">
            <p className="appli-trajet">Vous êtes transporteur ?</p>
            <p className="appli-sous">Demandes de devis, retours à vide{FEATURES.bourse ? ", bourse entre confrères" : ""}.</p>
            <Link href="/pro" className="appli-btn clair">Ouvrir l&apos;espace pro</Link>
          </section>
        )}
      </main>
    </div>
  );
}
