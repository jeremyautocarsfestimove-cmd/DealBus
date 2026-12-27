import Link from "next/link";
import { notFound } from "next/navigation";
import { depuis, STATUT_CLIENT, type StatutClient } from "@/lib/admin-crm";
import { demandeActive } from "@/lib/demandes";
import { ORGANISMES } from "@/lib/assistant-demande";
import { euros } from "@/lib/frais";
import { Trajet, jour, pluriel } from "../../../ui";
import { exigerAdmin } from "../../garde";
import { Chiffre, leJour } from "../../commun";
import { Ecrire } from "../../ecrire";

export const metadata = { title: "Fiche client", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const BUDGETS: Record<string, string> = { moins_1000: "Moins de 1 000 €", "1000_2000": "1 000 à 2 000 €", "2000_3000": "2 000 à 3 000 €", plus_3000: "Plus de 3 000 €" };
const PASTILLE: Record<string, string> = { en_cours: "or", client: "vert", prospect: "bleu", inactif: "bleu" };

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppAdminClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await exigerAdmin(`/app/admin/clients/${id}`);
  const { data: profil } = await db.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!profil) notFound();

  const [{ data: auth }, { data: demandes }, { data: missions }, { data: avis }, { data: convs }] = await Promise.all([
    db.auth.admin.getUserById(id),
    db.from("demandes").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    db.from("missions").select("*, transporteur:transporteurs(raison_sociale)").eq("client_id", id).order("created_at", { ascending: false }),
    db.from("avis").select("note, commentaire, created_at, transporteur:transporteurs(raison_sociale)").eq("client_id", id),
    db.from("support_conversations").select("id, sujet, statut, ouverte_par, created_at, updated_at, messages:support_messages(auteur, contenu, created_at)").eq("user_id", id).order("updated_at", { ascending: false }),
  ]);
  const D = (demandes ?? []) as any[], M = (missions ?? []) as any[], A = (avis ?? []) as any[], C = (convs ?? []) as any[];
  const { data: offres } = D.length ? await db.from("offres").select("demande_id, prix_ttc, created_at").in("demande_id", D.map((d) => d.id)) : { data: [] as any[] };
  const O = (offres ?? []) as any[];
  const prix = (dId: string) => O.filter((o) => o.demande_id === dId).map((o) => Number(o.prix_ttc));

  const MA = M.filter((m) => m.statut !== "annulee");
  const actives = D.filter(demandeActive).length;
  const statut: StatutClient = MA.length ? "client" : actives ? "en_cours" : D.length ? "inactif" : "prospect";
  const email = profil.email ?? auth?.user?.email ?? null;
  const connexion = auth?.user?.last_sign_in_at ?? null;
  const groupes = [...new Set(D.map((d) => d.organisme).filter(Boolean))].map((o) => ORGANISMES.find((x) => x.id === o)?.label ?? o);
  const budgets = [...new Set(D.map((d) => d.budget).filter((b) => b && b !== "inconnu"))].map((b) => BUDGETS[b as string] ?? b);

  // Historique, du plus récent au plus ancien
  const ev: { date: string; titre: string; detail?: string; c?: string }[] = [{ date: profil.created_at, titre: "Création du compte" }];
  for (const d of D) {
    ev.push({ date: d.created_at, titre: `Demande n° ${d.numero} déposée`, detail: `${d.depart_adresse} → ${d.arrivee_adresse}`, c: "o" });
    const od = O.filter((o) => o.demande_id === d.id).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    if (od.length) ev.push({ date: od[0].created_at, titre: `Première offre reçue sur la n° ${d.numero}`, detail: `${pluriel(od.length, "offre")} au total`, c: "o" });
    if (d.relancee_le) ev.push({ date: d.relancee_le, titre: `Relance sur la n° ${d.numero}` });
    if (d.annulation_demandee_at) ev.push({ date: d.annulation_demandee_at, titre: `Annulation demandée sur la n° ${d.numero}`, detail: d.annulation_motif ?? undefined });
  }
  for (const m of M) ev.push({ date: m.created_at, titre: `Offre acceptée, ${m.transporteur?.raison_sociale ?? "transporteur"}`, detail: euros(Number(m.prix_final)), c: "v" });
  for (const a of A) ev.push({ date: a.created_at, titre: `Avis ${a.note}/5${(a as any).transporteur?.raison_sociale ? `, ${(a as any).transporteur.raison_sociale}` : ""}`, detail: a.commentaire ?? undefined, c: "v" });
  ev.sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <main className="corps">
      <div className="ligne"><h1 className="q">{profil.nom || "Client sans nom"}</h1><span className={`pu ${PASTILLE[statut]}`}>{STATUT_CLIENT[statut].label}</span></div>
      <p className="s">Client depuis le {leJour(profil.created_at)}</p>
      <div className="duo">
        {profil.telephone ? <a className="btn clair" href={`tel:${String(profil.telephone).replace(/\s/g, "")}`}>Appeler</a> : <span className="btn clair off">Pas de téléphone</span>}
        {email ? <a className="btn clair" href={`mailto:${email}`}>E-mail</a> : <span className="btn clair off">Pas d&apos;e-mail</span>}
      </div>
      <Ecrire userId={id} libelle="Écrire au client dans DealBus" />

      <div className="groupe">
        <Chiffre a="Demandes" b={actives ? `${D.length}, dont ${pluriel(actives, "active")}` : D.length} />
        <Chiffre a="Offres reçues" b={O.length} />
        <Chiffre a="Missions" b={MA.length} />
        <Chiffre a="Volume de transport" b={euros(MA.reduce((s, m) => s + Number(m.prix_final), 0))} />
        <Chiffre a="Commissions" b={euros(MA.reduce((s, m) => s + Number(m.commission_montant), 0))} />
      </div>

      <h2>Demandes</h2>
      {D.map((d) => {
        const p = prix(d.id);
        return (
          <Link key={d.id} href={`/app/admin/demandes/${d.id}`} className="bloc">
            <div className="ligne"><span className={`pu ${d.statut === "confirmee" ? "vert" : demandeActive(d) ? "or" : "bleu"}`}>{d.statut === "confirmee" ? "Réservée" : d.statut === "annulee" ? "Annulée" : demandeActive(d) ? "En cours" : "Close"}</span><span className="s">n° {d.numero}</span></div>
            <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />
            <span className="s">{jour(String(d.date_aller))} · {pluriel(d.passagers, "passager")} · {p.length ? `${pluriel(p.length, "offre")}, dès ${euros(Math.min(...p))}` : "aucune offre"}</span>
          </Link>
        );
      })}
      {!D.length && <p className="s">Aucune demande : compte créé sans dépôt.</p>}

      {M.length > 0 && <h2>Missions</h2>}
      {M.map((m) => {
        const d = D.find((x) => x.id === m.demande_id);
        const souci = m.statut === "annulee" || m.statut === "litige";
        return (
          <Link key={m.id} href={souci ? "/app/admin/litiges" : d ? `/app/admin/demandes/${d.id}` : "/app/admin/missions"} className="bloc">
            <div className="ligne"><span className={`pu ${souci ? "or" : "vert"}`}>{m.statut === "annulee" ? "Annulée" : m.statut === "litige" ? "Litige" : m.statut === "terminee" ? "Terminée" : "À venir"}</span><span className="px">{euros(Number(m.prix_final))}</span></div>
            <span className="t">{m.transporteur?.raison_sociale ?? "Transporteur"}</span>
            <span className="s">{d ? `Demande n° ${d.numero} · ${jour(String(d.date_aller))} · ` : ""}commission {euros(Number(m.commission_montant))}</span>
          </Link>
        );
      })}

      {C.length > 0 && <h2>Échanges avec DealBus</h2>}
      {C.map((c) => {
        const dernier = [...(c.messages ?? [])].sort((a: any, b: any) => (a.created_at < b.created_at ? 1 : -1))[0];
        return (
          <Link key={c.id} href={`/app/admin/messages/${c.id}`} className="bloc">
            <div className="ligne"><span className={`pu ${c.statut === "ouverte" ? "or" : "bleu"}`}>{c.statut === "ouverte" ? "Ouverte" : "Close"}</span><span className="s">{depuis(c.updated_at)}</span></div>
            <span className="t">{c.sujet ?? (c.ouverte_par === "admin" ? "Message de DealBus" : "Demande d'aide")}</span>
            {dernier && <span className="s deux">{dernier.auteur === "admin" ? "Vous : " : "Client : "}{dernier.contenu}</span>}
          </Link>
        );
      })}

      <h2>Profil</h2>
      <div className="groupe recap fiche">
        <div className="ligne"><span>E-mail</span><b>{email ?? "Inconnu"}</b></div>
        <div className="ligne"><span>E-mail vérifié</span><b>{auth?.user?.email_confirmed_at ? `Oui, le ${leJour(auth.user.email_confirmed_at)}` : "Non"}</b></div>
        <div className="ligne"><span>Téléphone</span><b>{profil.telephone ?? "Non renseigné"}</b></div>
        <div className="ligne"><span>Dernière connexion</span><b>{connexion ? `${leJour(connexion)} (${depuis(connexion)})` : "Jamais"}</b></div>
        {groupes.length > 0 && <div className="ligne"><span>Type de groupe</span><b>{groupes.join(", ")}</b></div>}
        {budgets.length > 0 && <div className="ligne"><span>Budget indiqué</span><b>{budgets.join(", ")}</b></div>}
        {A.length > 0 && <div className="ligne"><span>Avis laissés</span><b>{A.map((a) => `${a.note}/5`).join(", ")}</b></div>}
      </div>

      <h2>Historique</h2>
      <div className="groupe">
        {ev.map((e, i) => <div key={i} className="fil"><i className={e.c ?? ""} /><span><b>{e.titre}</b>{e.detail && <><br />{e.detail}</>}<small>{leJour(e.date)} · {depuis(e.date)}</small></span></div>)}
      </div>
    </main>
  );
}
