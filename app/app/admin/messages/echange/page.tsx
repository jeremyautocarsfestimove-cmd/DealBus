import Link from "next/link";
import { notFound } from "next/navigation";
import { LIBELLES_INFRACTION, detecterContacts, detecterPrix } from "@/lib/messagerie";
import { ville } from "@/lib/pro";
import { exigerAdmin } from "../../garde";
import { quand } from "../../commun";
import { Action } from "../../actions";

export const metadata = { title: "Conversation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Lecture d'une conversation client ↔ transporteur, pour la modération et les litiges.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminEchange({ searchParams }: { searchParams: Promise<{ d?: string; t?: string }> }) {
  const { d, t } = await searchParams;
  if (!d || !t) notFound();
  const { db } = await exigerAdmin("/app/admin/messages?vue=echanges");
  const [{ data: M }, { data: demande }, { data: tr }] = await Promise.all([
    db.from("messages").select("id, auteur_role, contenu, created_at, lu_le").eq("demande_id", d).eq("transporteur_id", t).order("created_at", { ascending: true }),
    db.from("demandes").select("id, numero, depart_adresse, arrivee_adresse").eq("id", d).maybeSingle(),
    db.from("transporteurs").select("id, raison_sociale").eq("id", t).maybeSingle(),
  ]);
  const messages = (M ?? []) as any[];
  if (!messages.length) notFound();
  const D = demande as any, T = tr as any;

  return (
    <main className="corps conv">
      <p className="s c">
        {D ? <><b>{ville(D.depart_adresse)} → {ville(D.arrivee_adresse)}</b><br /><Link href={`/app/admin/demandes/${D.id}`} className="voir">Demande n° {D.numero}</Link></> : <b>Demande supprimée</b>}
        {T && <> · <Link href={`/app/admin/transporteurs/${T.id}`} className="voir">{T.raison_sociale}</Link></>}
        <br />Client à gauche, transporteur à droite.
      </p>
      {messages.map((m) => {
        const pro = m.auteur_role === "transporteur";
        const signes = [...detecterContacts(m.contenu).map((x) => (LIBELLES_INFRACTION as Record<string, string>)[x] ?? x), ...(pro && detecterPrix(m.contenu).length ? ["un prix"] : [])];
        const retire = String(m.contenu).startsWith("[Message supprimé");
        return (
          <div key={m.id} className={`bulle${pro ? " moi" : ""}${signes.length ? " signale" : ""}`}>
            <p>{m.contenu}</p>
            <small>{pro ? "Transporteur" : "Client"} · {quand(m.created_at)}{m.lu_le ? " · lu" : ""}</small>
            {signes.length > 0 && <small className="erreur">À vérifier : {signes.join(", ")}</small>}
            {!retire && <Action url="/api/admin/messages" corps={{ id: m.id, action: "supprimer" }} libelle="Supprimer ce message" classe="petit" confirmer="Supprimer ce message ? Son texte sera remplacé par « Message supprimé par DealBus »." />}
          </div>
        );
      })}
    </main>
  );
}
