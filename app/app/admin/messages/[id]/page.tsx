import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerAdmin } from "../../garde";
import { quand } from "../../commun";
import { Repondre } from "../../ecrire";

export const metadata = { title: "Conversation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Une conversation du support : fil des messages, réponse (envoyée aussi par e-mail), clôture.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminConversation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await exigerAdmin(`/app/admin/messages/${id}`);
  const { data: c } = await db.from("support_conversations").select("*, profil:profiles(nom, email, telephone, role), demande:demandes(id, numero)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const conv = c as any;
  const { data: M } = await db.from("support_messages").select("id, auteur, contenu, created_at, lu_le").eq("conversation_id", id).order("created_at", { ascending: true });
  const messages = (M ?? []) as any[];
  const p = conv.profil;
  const fiche = p?.role === "client" ? `/app/admin/clients/${conv.user_id}` : null;

  return (
    <>
      <main className="corps conv">
        <p className="s c">
          <b>{p?.nom || p?.email || "Compte supprimé"}</b>{p?.role === "transporteur" ? ", transporteur" : p?.role === "client" ? ", client" : ""}
          {p?.email && <><br />{p.email}{p.telephone ? ` · ${p.telephone}` : ""}</>}
          {conv.sujet && <><br />Sujet : {conv.sujet}</>}
          {(fiche || conv.demande) && <><br />{fiche && <Link href={fiche} className="voir">Voir la fiche</Link>}{fiche && conv.demande ? " · " : ""}{conv.demande && <Link href={`/app/admin/demandes/${conv.demande.id}`} className="voir">Demande n° {conv.demande.numero}</Link>}</>}
        </p>
        {messages.map((m) => (
          <div key={m.id} className={`bulle${m.auteur === "admin" ? " moi" : ""}`}><p>{m.contenu}</p><small>{quand(m.created_at)}{m.auteur === "admin" && m.lu_le ? " · lu" : ""}</small></div>
        ))}
        {!messages.length && <p className="s c">Aucun message dans cette conversation.</p>}
        {conv.statut !== "ouverte" && <p className="s c">Conversation close.</p>}
      </main>
      <Repondre convId={id} ouverte={conv.statut === "ouverte"} aLire={messages.some((m) => m.auteur === "user" && !m.lu_le)} />
    </>
  );
}
