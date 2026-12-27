import Link from "next/link";
import { detecterContacts, detecterPrix } from "@/lib/messagerie";
import { depuis } from "@/lib/admin-crm";
import { initiales, ville } from "@/lib/pro";
import { Ic, Vide } from "../../ui";
import { exigerAdmin } from "../garde";
import { Bascule } from "../commun";

export const metadata = { title: "Messages", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Messages de l'administration : le support (aide demandée à DealBus) et les conversations client ↔ transporteur à modérer.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminMessages({ searchParams }: { searchParams: Promise<{ vue?: string; f?: string }> }) {
  const { vue = "support", f = "" } = await searchParams;
  const { db } = await exigerAdmin("/app/admin/messages");
  const bascule = <Bascule choix={[["/app/admin/messages", "Support"], ["/app/admin/messages?vue=echanges", "Conversations"]]} actif={vue === "echanges" ? "/app/admin/messages?vue=echanges" : "/app/admin/messages"} />;

  if (vue === "echanges") {
    const { data } = await db.from("messages")
      .select("id, demande_id, transporteur_id, auteur_role, contenu, created_at, demande:demandes(numero, depart_adresse, arrivee_adresse, statut), transporteur:transporteurs(raison_sociale)")
      .order("created_at", { ascending: false }).limit(1000);
    const convs = new Map<string, any>();
    for (const m of (data ?? []) as any[]) {
      const cle = `${m.demande_id}:${m.transporteur_id}`;
      if (!convs.has(cle)) convs.set(cle, { cle, d: m.demande_id, t: m.transporteur_id, demande: m.demande, transporteur: m.transporteur, dernier: m, nb: 0, suspects: 0 });
      const c = convs.get(cle);
      c.nb++;
      // Coordonnées ou prix passés malgré les filtres
      if (detecterContacts(m.contenu).length > 0 || (m.auteur_role === "transporteur" && detecterPrix(m.contenu).length > 0)) c.suspects++;
    }
    const toutes = [...convs.values()].map((c) => ({ ...c, attente: c.dernier.auteur_role === "client" && Date.now() - new Date(c.dernier.created_at).getTime() > 24 * 3600 * 1000 }));
    const aVerifier = toutes.filter((c) => c.suspects > 0), attente = toutes.filter((c) => c.attente);
    const liste = f === "verifier" ? aVerifier : f === "attente" ? attente : toutes;
    const lien = (k: string) => `/app/admin/messages?vue=echanges${k ? `&f=${k}` : ""}`;
    return (
      <>
        <main className="corps">
          {bascule}
          <div className="onglets">
            <Link href={lien("")} className={!f ? "on" : ""}>Toutes · {toutes.length}</Link>
            <Link href={lien("verifier")} className={f === "verifier" ? "on" : ""}>À vérifier · {aVerifier.length}</Link>
            <Link href={lien("attente")} className={f === "attente" ? "on" : ""}>Sans réponse · {attente.length}</Link>
          </div>
          {liste.map((c) => (
            <Link key={c.cle} href={`/app/admin/messages/echange?d=${c.d}&t=${c.t}`} className="bloc">
              <div className="ligne"><span className={`pu ${c.suspects ? "or" : c.attente ? "bleu" : "vert"}`}>{c.suspects ? `${c.suspects} à vérifier` : c.attente ? "Sans réponse depuis 24 h" : c.demande?.statut === "confirmee" ? "Mission conclue" : "Rien à signaler"}</span><span className="s">{depuis(c.dernier.created_at)}</span></div>
              <span className="t">{c.demande ? `${ville(c.demande.depart_adresse)} → ${ville(c.demande.arrivee_adresse)}` : "Demande supprimée"}</span>
              <span className="s">{c.demande ? `n° ${c.demande.numero} · ` : ""}{c.transporteur?.raison_sociale ?? "Transporteur"} · {c.nb} message{c.nb > 1 ? "s" : ""}</span>
              <span className="s deux">{c.dernier.auteur_role === "client" ? "Client : " : "Transporteur : "}{c.dernier.contenu}</span>
            </Link>
          ))}
          {!liste.length && <Vide titre="Aucune conversation" texte="Rien dans cette liste." />}
        </main>
      </>
    );
  }

  const { data: C } = await db.from("support_conversations")
    .select("id, sujet, statut, ouverte_par, updated_at, profil:profiles(nom, email, role), demande:demandes(numero)")
    .order("updated_at", { ascending: false }).limit(300);
  const ids = ((C ?? []) as any[]).map((c) => c.id);
  const { data: M } = ids.length ? await db.from("support_messages").select("conversation_id, auteur, contenu, created_at, lu_le").in("conversation_id", ids).order("created_at", { ascending: false }) : { data: [] as any[] };
  const convs = ((C ?? []) as any[]).map((c) => {
    const m = ((M ?? []) as any[]).filter((x) => x.conversation_id === c.id);
    return { ...c, dernier: m[0], nonLus: m.filter((x) => x.auteur === "user" && !x.lu_le).length };
  });
  const ouvertes = convs.filter((c) => c.statut === "ouverte").sort((a, b) => Number(b.nonLus > 0) - Number(a.nonLus > 0)), closes = convs.filter((c) => c.statut !== "ouverte");
  const liste = f === "closes" ? closes : ouvertes;
  const qui: Record<string, string> = { client: "Client", transporteur: "Transporteur", admin: "Admin" };

  return (
    <>
      <main className="corps">
        {bascule}
        <div className="onglets">
          <Link href="/app/admin/messages" className={f !== "closes" ? "on" : ""}>Ouvertes · {ouvertes.length}</Link>
          <Link href="/app/admin/messages?f=closes" className={f === "closes" ? "on" : ""}>Closes · {closes.length}</Link>
        </div>
        {liste.map((c) => {
          const nom = c.profil?.nom || c.profil?.email || "Compte supprimé";
          return (
            <Link key={c.id} href={`/app/admin/messages/${c.id}`} className="bloc">
              <div className="offre-t"><span className="av">{initiales(nom)}</span><span className="g"><b>{nom}</b><span className="s coupe">{[qui[c.profil?.role] ?? "", c.demande ? `demande n° ${c.demande.numero}` : "", depuis(c.updated_at)].filter(Boolean).join(" · ")}</span></span>{c.nonLus > 0 && <span className="pu or">{c.nonLus} à lire</span>}</div>
              {c.sujet && <span className="t">{c.sujet}</span>}
              <div className="bas-t"><span className="s deux">{c.dernier ? `${c.dernier.auteur === "admin" ? "Vous : " : ""}${c.dernier.contenu}` : "Aucun message"}</span><Ic n="droite" className="ch2" /></div>
            </Link>
          );
        })}
        {!liste.length && <Vide titre="Aucun message" texte={f === "closes" ? "Aucune conversation close." : "Personne n'attend de réponse."} />}
        <p className="s">Pour écrire le premier à quelqu&apos;un, ouvrez sa fiche dans « Comptes ».</p>
      </main>
    </>
  );
}
