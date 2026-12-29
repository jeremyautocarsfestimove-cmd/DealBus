import Link from "next/link";
import { redirect } from "next/navigation";
import { SupprimerMotif } from "../../supprimer";
import { MOTIFS_BOURSE } from "@/lib/motifs";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur, initiales } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { phraseCommission } from "@/lib/bourse";
import { EcranOk, Ic, Trajet, Vide, heure, jour } from "../../ui";
import { Reprendre } from "./actions";

export const metadata = { title: "Entre confrères", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { transfert: "transfert", journee: "journée", sejour: "séjour" };

// Bourse entre confrères (maquette validée) : missions à reprendre, mes missions, confier une mission.
// Sans abonnement : le confrère qui reprend règle la commission d'un transport classique.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProBourse({ searchParams }: { searchParams: Promise<{ vue?: string; reprise?: string }> }) {
  const { vue, reprise } = await searchParams;
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.bourse) redirect("/app/pro");
  const moi = ctx.user.id;

  const admin = createAdminClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ data: ouvertes }, { data: miennes }, { data: reprises }] = await Promise.all([
    admin.from("missions_confreres").select("id, type, depart_adresse, depart_departement, arrivee_adresse, date_mission, heure, places, nb_vehicules, prix_ht, precisions")
      .eq("statut", "publiee").neq("auteur_id", moi).gte("date_mission", aujourdhui).order("date_mission", { ascending: true }),
    admin.from("missions_confreres").select("*").eq("auteur_id", moi).neq("statut", "annulee").gte("date_mission", aujourdhui).order("date_mission", { ascending: true }),
    admin.from("missions_confreres").select("*").eq("repreneur_id", moi).eq("statut", "reprise").gte("date_mission", aujourdhui).order("date_mission", { ascending: true }),
  ]);
  const O = (ouvertes ?? []) as any[], Mi = (miennes ?? []) as any[], R = (reprises ?? []) as any[];

  // Coordonnées de l'autre partie, uniquement pour les missions reprises
  const autres = [...new Set([...Mi.map((m) => m.repreneur_id), ...R.map((m) => m.auteur_id)].filter(Boolean))] as string[];
  const fiches = new Map<string, { societe: string; nom: string; tel: string; email: string }>();
  if (autres.length) {
    const [{ data: ts }, { data: ps }] = await Promise.all([
      admin.from("transporteurs").select("id, raison_sociale, departement_siege").in("id", autres),
      admin.from("profiles").select("id, nom, telephone, email").in("id", autres),
    ]);
    for (const id of autres) {
      const t = (ts ?? []).find((x: any) => x.id === id) as any, p = (ps ?? []).find((x: any) => x.id === id) as any;
      fiches.set(id, { societe: `${t?.raison_sociale ?? "Confrère"}${t?.departement_siege ? ` (${String(t.departement_siege).trim()})` : ""}`, nom: p?.nom ?? "", tel: p?.telephone ?? "", email: p?.email ?? "" });
    }
  }
  const detail = (m: any) => [jour(String(m.date_mission)), m.heure ? heure(String(m.heure)) : "", TYPES[m.type] ?? m.type, m.nb_vehicules > 1 ? `${m.nb_vehicules} véhicules` : "", `${m.places} places`].filter(Boolean).join(" · ");
  const Tete = ({ m }: { m: any }) => (
    <div className="tete-t"><span className="g"><Trajet de={m.depart_adresse} vers={m.arrivee_adresse} /><span className="s">{detail(m)}</span></span><span className="px">{Number(m.prix_ht).toLocaleString("fr-FR")} € <small>HT</small></span></div>
  );
  const Contact = ({ id }: { id: string }) => {
    const f = fiches.get(id);
    if (!f) return null;
    return (
      <>
        <div className="offre-t"><span className="av">{initiales(f.societe)}</span><span className="g"><b>{f.societe}</b><span className="s">{[f.nom, f.email].filter(Boolean).join(" · ")}</span></span></div>
        <div className="duo">
          {f.tel ? <a href={`tel:${f.tel.replace(/\s/g, "")}`} className="btn clair">Appeler</a> : <span />}
          {f.email ? <a href={`mailto:${f.email}`} className="btn clair">Écrire</a> : <span />}
        </div>
      </>
    );
  };

  // Mission tout juste reprise : l'écran de confirmation, avec les coordonnées du confrère
  const prise = reprise ? R.find((m) => m.id === reprise) : null;
  if (prise) {
    return (
      <>
        <EcranOk titre="Mission reprise" texte={`Le confrère est prévenu. Vous traitez la suite directement avec lui. ${phraseCommission(Number(prise.prix_ht))}`}>
          <section className="bloc fort large"><Tete m={prise} />{prise.precisions && <span className="s" style={{ whiteSpace: "pre-line" }}>{prise.precisions}</span>}<Contact id={prise.auteur_id} /></section>
        </EcranOk>
        <div className="pied"><Link href="/app/pro/bourse" className="btn">Revenir à la bourse</Link></div>
      </>
    );
  }

  const mesMissions = vue === "miennes";
  return (
    <>
      <div className="titre-page"><h1>Entre confrères</h1><Link href="/app/pro/bourse/publier" className="plus" aria-label="Confier une mission"><Ic n="plus" /></Link></div>
      <main className="corps">
        <div className="onglets">
          <Link href="/app/pro/bourse" className={mesMissions ? "" : "on"}>À reprendre · {O.length}</Link>
          <Link href="/app/pro/bourse?vue=miennes" className={mesMissions ? "on" : ""}>Mes missions · {Mi.length + R.length}</Link>
        </div>

        {!mesMissions && O.map((m) => (
          <section key={m.id} className="bloc">
            <Tete m={m} />
            {m.precisions && <span className="s" style={{ whiteSpace: "pre-line" }}>{m.precisions}</span>}
            <div className="inclus"><span className="v">Confrère vérifié</span>{m.depart_departement && <span>Départ dans le {m.depart_departement}</span>}</div>
            <span className="s">{phraseCommission(Number(m.prix_ht))}</span>
            <Reprendre id={m.id} commission={phraseCommission(Number(m.prix_ht))} />
          </section>
        ))}
        {!mesMissions && !O.length && <Vide titre="Aucune mission à reprendre" texte="Vous êtes prévenu dès qu'un confrère publie une mission." />}

        {mesMissions && R.map((m) => (
          <section key={m.id} className="bloc fort"><span className="pu vert">Reprise par vous</span><Tete m={m} /><Contact id={m.auteur_id} /></section>
        ))}
        {mesMissions && Mi.map((m) => (
          <section key={m.id} className="bloc">
            <span className={`pu ${m.statut === "reprise" ? "vert" : "bleu"}`}>{m.statut === "reprise" ? "Reprise par un confrère" : "En ligne"}</span>
            <Tete m={m} />
            {m.statut === "reprise" ? <Contact id={m.repreneur_id} /> : <Link href={`/app/pro/bourse/publier?modifier=${m.id}`} className="petit">Modifier</Link>}
            <SupprimerMotif url="/api/bourse" methode="PATCH" corps={{ id: m.id, action: "supprimer" }} motifs={MOTIFS_BOURSE} bouton="Supprimer cette mission"
              aide={m.statut === "reprise" ? "Un confrère a repris cette mission : il est prévenu avec votre motif." : "La mission sort de la bourse. Pourquoi la supprimez-vous ?"} />
          </section>
        ))}
        {mesMissions && !Mi.length && !R.length && <Vide titre="Aucune mission" texte="Confiez une mission que vous ne pouvez pas assurer : un confrère vérifié la reprend." href="/app/pro/bourse/publier" bouton="Confier une mission" />}

        <p className="s">Sans abonnement. Publier est gratuit : le confrère qui reprend une mission règle la même commission que pour un transport classique.</p>
      </main>
    </>
  );
}
