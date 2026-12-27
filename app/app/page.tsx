import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros, fraisPayesParClient } from "@/lib/frais";
import { ville } from "@/lib/pro";
import { LogoDealbus } from "./logo";
import { ActiverModeApp } from "./activer";
import { Ic, Suivi, Trajet, heure, jour, jourCourt, pluriel } from "./ui";

// Accueil client de l'appli DealBus (maquette validée, écran 2).
// Recherche de trajet, demande en cours avec son suivi, autocars à prix réduit, alerte.
// Un transporteur est envoyé vers son espace. /app?quitter=1 revient au site normal.
export const metadata = { title: "DealBus, l'appli", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAccueil({ searchParams }: { searchParams: Promise<{ quitter?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // Sans compte connecté, l'appli s'ouvre toujours sur l'écran de bienvenue (écran 1)
  if (!user && (await searchParams).quitter === undefined) redirect("/app/connexion");
  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [{ data: profil }, { data: retours }, { data: demandes }] = await Promise.all([
    user ? supabase.from("profiles").select("nom, role").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null as any }),
    FEATURES.retours
      ? supabase.from("retours_vide").select("id, depart_adresse, arrivee_adresse, date_dispo, heure_apres, places, prix_fixe")
          .in("statut", ["publie", "demande_recue"]).gte("date_dispo", aujourdhui).order("date_dispo", { ascending: true }).limit(4)
      : Promise.resolve({ data: [] as any[] }),
    user
      ? supabase.from("demandes").select("id, depart_adresse, arrivee_adresse, date_aller, passagers, type_trajet, organisme").eq("client_id", user.id).eq("statut", "ouverte")
          .gte("date_aller", aujourdhui).order("created_at", { ascending: false }).limit(1)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const demande = ((demandes ?? []) as any[])[0] ?? null;
  let nbOffres = 0, meilleure: number | null = null;
  if (demande) {
    const { data: offres } = await supabase.from("offres").select("prix_ttc, statut").eq("demande_id", demande.id);
    for (const o of (offres ?? []) as any[]) {
      if (o.statut === "non_retenue") continue;
      nbOffres += 1;
      const p = Number(o.prix_ttc);
      if (p > 0 && (meilleure === null || p < meilleure)) meilleure = p;
    }
  }
  const prixRetour = (p: number) => (FEATURES.fraisService ? euros(calculFrais(Number(p)).total) : euros(Number(p)));
  const liste = (retours ?? []) as any[];
  const prenom = (profil?.nom ?? "").trim().split(/\s+/)[0] ?? "";

  return (
    <>
      <ActiverModeApp role={profil?.role ?? null} connecte={!!user} />
      <header className="hero">
        <div className="ligne">
          <div className="marque"><LogoDealbus className="o-lg" /></div>
          {/* La cloche : un point orange quand des offres attendent, sinon elle mène à la création d'une alerte */}
          <Link href={demande && nbOffres ? `/app/demandes/${demande.id}` : "/app/alerte"} className="cloche" aria-label={nbOffres ? `${pluriel(nbOffres, "offre")} à comparer` : "Créer une alerte"}>
            <Ic n="cloche" />{nbOffres > 0 && <i />}
          </Link>
        </div>
        <h1>{prenom ? <>Bonjour {prenom},<br />où part votre groupe ?</> : "Où part votre groupe ?"}</h1>
      </header>
      <main className="corps">
        <Link href="/app/devis" className="recherche" aria-label="Demander un devis">
          <span className="pt a" /><span><small>Départ</small><em>Ville de départ</em></span>
          <span className="sep" />
          <span className="pt b" /><span><small>Destination</small><em>Ville, lieu, adresse</em></span>
          <span className="aller"><Ic n="fleche" /></span>
        </Link>

        {demande ? (
          <>
            <h2>Votre demande en cours</h2>
            <Link href={`/app/demandes/${demande.id}`} className="demande">
              <span className="ligne">
                <span className={`pu ${nbOffres ? "or" : "bleu"}`}>{nbOffres ? `${pluriel(nbOffres, "offre")} reçue${nbOffres > 1 ? "s" : ""}` : "En attente d'offres"}</span>
              </span>
              <Trajet de={demande.depart_adresse} vers={demande.arrivee_adresse} />
              <span className="s">{jour(demande.date_aller)} · {pluriel(demande.passagers, "passager")}{demande.type_trajet === "aller_retour" ? " · aller-retour" : ""}</span>
              <Suivi etape={nbOffres ? 1 : 0} />
              {meilleure !== null && (
                <span className="ligne"><span className="s">Meilleure offre</span><span className="px" style={{ color: "var(--orange-t)" }}>{fraisPayesParClient(demande.organisme) ? euros(calculFrais(meilleure).total) : euros(meilleure)}</span></span>
              )}
              <span className={`btn ${nbOffres ? "" : "clair"}`}>{nbOffres ? "Comparer les offres" : "Voir ma demande"}</span>
            </Link>
          </>
        ) : (
          <>
            <h2>Comment ça marche</h2>
            <div className="etapes3">
              <div><b>1</b><strong>Votre trajet</strong>Décrivez-le en une minute.</div>
              <div><b>2</b><strong>Des offres</strong>Les transporteurs répondent.</div>
              <div><b>3</b><strong>Votre choix</strong>Vous réservez la meilleure.</div>
            </div>
          </>
        )}

        {FEATURES.retours && (
          <>
            {liste.length > 0 && (
              <>
                <div className="ligne"><h2>Autocars à prix réduit</h2><Link href="/app/retours" className="voir">Tout voir</Link></div>
                <p className="s expl">Ces autocars font déjà ce trajet sans passagers. Vous en profitez à prix réduit.</p>
                <div className="rail">
                  {liste.map((r) => (
                    <Link key={r.id} href="/app/retours" className="billet">
                      <span className="bv"><b>{ville(r.depart_adresse)}</b><Ic n="fleche" /><b>{ville(r.arrivee_adresse)}</b></span>
                      <span className="s">{jourCourt(r.date_dispo)}{r.heure_apres ? ` · après ${heure(r.heure_apres)}` : ""}</span>
                      <span className="bp"><span className="s">Autocar entier<br />{r.places} places</span><span className="px">{prixRetour(r.prix_fixe)}</span></span>
                    </Link>
                  ))}
                </div>
              </>
            )}
            <Link href="/app/alerte" className="bandeau">
              <Ic n="cloche" />
              <span><b>{liste.length ? "Pas le bon trajet ?" : "Des autocars à prix réduit"}</b><br />Soyez prévenu quand un autocar passe par chez vous.</span>
              <Ic n="droite" />
            </Link>
          </>
        )}

        {!user && <Link href="/app/pro" className="petit">Vous êtes transporteur ? Ouvrir l&apos;espace pro</Link>}
      </main>
    </>
  );
}
