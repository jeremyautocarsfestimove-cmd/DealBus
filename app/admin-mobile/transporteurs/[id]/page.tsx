import Link from "next/link";
import { initiales } from "@/lib/pro";
import { EcranOk, Ic, Rang, Vide } from "../../ui";
import { exigerAdmin, ilYA } from "../../garde";
import { Action } from "../../actions";

export const metadata = { title: "Dossier transporteur", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const SECTEURS: Record<string, string> = { autocariste: "Autocariste", vtc: "VTC", taxi: "Taxi", loti: "LOTI" };

// Dossier d'un transporteur (maquette validée) : la fiche, le titre d'exercice à contrôler, puis valider ou refuser.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminTransporteur({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fait?: string }> }) {
  const { id } = await params;
  const { fait } = await searchParams;
  const { db } = await exigerAdmin(`/admin/transporteurs/${id}`);
  const { data } = await db.from("transporteurs").select("*, profile:profiles(nom, telephone, email), zones:transporteur_zones(departement), vehicules(id)").eq("id", id).maybeSingle();
  const t = data as any;
  if (!t) return <main className="corps"><Vide titre="Transporteur introuvable" texte="Ce dossier n'existe plus." href="/admin/transporteurs" bouton="Revenir aux transporteurs" /></main>;

  if (fait === "valide" && t.statut === "valide") {
    return (
      <>
        <EcranOk titre="Transporteur validé" texte={`${t.raison_sociale} reçoit maintenant les demandes de ses zones. Un e-mail de bienvenue lui est envoyé.`} />
        <div className="pied"><Link href="/admin/transporteurs" className="btn">Revenir aux transporteurs</Link></div>
      </>
    );
  }
  const tel = t.profile?.telephone ? String(t.profile.telephone).replace(/\s/g, "") : "";
  const ici = `/admin/transporteurs/${id}`;
  const L = ({ a, b }: { a: string; b: React.ReactNode }) => <div className="ligne"><span>{a}</span><b>{b}</b></div>;

  return (
    <>
      <main className="corps">
        <section className="bloc">
          <div className="offre-t"><span className="av">{initiales(t.raison_sociale ?? "T")}</span><span className="g"><b>{t.raison_sociale}</b><span className="s">{SECTEURS[t.secteur] ?? t.secteur} · inscrit {ilYA(t.created_at).toLowerCase()}</span></span>
            <span className={`pu ${t.statut === "valide" ? "vert" : t.statut === "en_attente" ? "or" : "bleu"}`}>{t.statut === "valide" ? "Validé" : t.statut === "en_attente" ? "À valider" : "Suspendu"}</span></div>
          <div className="recap fiche">
            <L a="SIREN" b={t.siren} />
            <L a="Titre d'exercice" b={t.licence_transport || "Non indiqué"} />
            <L a="Siège" b={`Département ${String(t.departement_siege ?? "").trim()}`} />
            <L a="Contact" b={t.profile?.nom ?? "Non indiqué"} />
            <L a="E-mail" b={t.profile?.email ?? "Non indiqué"} />
            <L a="Zones" b={((t.zones ?? []) as any[]).map((z) => z.departement).join(", ") || "Aucune"} />
            <L a="Véhicules déclarés" b={(t.vehicules ?? []).length} />
            {t.statut === "valide" && <L a="Missions" b={`${t.nb_missions ?? 0}${t.note_moyenne ? ` · ★ ${String(t.note_moyenne).replace(".", ",")}` : ""}`} />}
          </div>
          <div className="duo">
            {tel ? <a href={`tel:${tel}`} className="btn clair">Appeler</a> : <span />}
            {t.profile?.email ? <a href={`mailto:${t.profile.email}`} className="btn clair">Écrire</a> : <span />}
          </div>
        </section>
        <p className="lab">Documents à contrôler</p>
        <div className="groupe">
          <div className="rang"><span className="ic"><Ic n="doc" /></span><b>Titre d&apos;exercice</b><small className={t.licence_transport ? "" : "alerte-t"}>{t.licence_transport || "Manquant"}</small><span /></div>
          {t.rc_pro_url
            ? <a href={t.rc_pro_url} target="_blank" rel="noreferrer" className="rang"><Rang icone="doc" titre="Assurance RC Pro" detail="Voir" /></a>
            : <div className="rang"><span className="ic"><Ic n="doc" /></span><b>Assurance RC Pro</b><small className="alerte-t">Manquante</small><span /></div>}
          <div className="rang"><span className="ic"><Ic n="ok" /></span><b>CGU acceptées</b><small className={t.cgu_version ? "" : "alerte-t"}>{t.cgu_version ? `Version ${t.cgu_version}` : "Pas encore"}</small><span /></div>
        </div>
        <div className="groupe"><Link href={`/admin/transporteurs/${id}?complet=1`} className="rang"><Rang icone="liste" titre="Fiche complète" detail="Missions, avis, véhicules" /></Link></div>
        {t.suppression_demandee_at && <p className="erreur">Suppression du compte demandée le {new Date(t.suppression_demandee_at).toLocaleDateString("fr-FR")}.</p>}
        {t.statut === "valide" && <Action url="/api/admin/transporteurs" corps={{ id, action: "suspendre" }} libelle="Suspendre ce transporteur" classe="btn clair" confirmer="Suspendre ce transporteur ? Il ne recevra plus de demandes." />}
        {t.statut === "suspendu" && <Action url="/api/admin/transporteurs" corps={{ id, action: "reactiver" }} libelle="Réactiver ce transporteur" confirmer="Réactiver ce transporteur ? Il recevra de nouveau les demandes de ses zones." />}
      </main>
      {t.statut === "en_attente" && (
        <div className="pied">
          <Action url="/api/admin/transporteurs" corps={{ id, action: "valider" }} libelle="Valider" apres={`${ici}?fait=valide`} />
          <Action url="/api/admin/transporteurs" corps={{ id, action: "refuser" }} libelle="Refuser" classe="btn clair" confirmer="Refuser ce dossier ? Le transporteur est prévenu par e-mail." apres="/admin/transporteurs" />
          <p className="s c">Le transporteur est prévenu par e-mail dans les deux cas.</p>
        </div>
      )}
    </>
  );
}
