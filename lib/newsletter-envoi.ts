// Abonnés et envoi des newsletters (serveur uniquement).
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CAMPAGNE_FROM, REPLY_TO } from "@/lib/expediteur";
import { enTetesDesinscription, ID_TEST, lienDesinscription, type Liste } from "@/lib/desinscription";
import type { Contexte, Numero } from "@/lib/newsletter";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Admin = SupabaseClient<any, any, any>;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAR_APPEL = 500;

// Supabase renvoie 1 000 lignes au plus par lecture : on lit page par page.
async function tout<T>(page: (de: number, a: number) => PromiseLike<{ data: any; error: any }>): Promise<T[]> {
  const lignes: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await page(de, de + 999);
    if (error) throw new Error(error.message);
    lignes.push(...((data ?? []) as T[]));
    if ((data ?? []).length < 1000) return lignes;
  }
}

// Adresses des comptes à qui la newsletter peut partir. Une personne qui a
// répondu STOP à la prospection est écartée, comme un transporteur non validé.
async function comptes(admin: Admin, liste: Liste): Promise<Set<string>> {
  const role = liste === "clients" ? "client" : "transporteur";
  const profils = await tout<{ id: string; email: string | null }>((a, b) =>
    admin.from("profiles").select("id, email").eq("role", role).order("id").range(a, b));
  const valides = liste === "transporteurs"
    ? new Set((await tout<{ id: string }>((a, b) => admin.from("transporteurs").select("id").eq("statut", "valide").order("id").range(a, b))).map((t) => t.id))
    : null;
  const stops = new Set<string>();
  for (const table of ["prospects", "prospects_clients"]) {
    for (const s of await tout<{ email: string }>((a, b) => admin.from(table).select("email").eq("statut", "stop").order("id").range(a, b))) stops.add(s.email.trim().toLowerCase());
  }
  return new Set(profils
    .filter((p) => !valides || valides.has(p.id))
    .map((p) => (p.email ?? "").trim().toLowerCase())
    .filter((e) => EMAIL_RE.test(e) && !e.endsWith("@exemple.fr") && !stops.has(e)));
}

type Abonne = { id: string; email: string; source: string };

// Ajoute les nouveaux comptes (sans toucher aux désinscrits), puis renvoie les
// abonnés qui n'ont pas encore reçu ce numéro.
export async function destinataires(admin: Admin, numero: Numero): Promise<Abonne[]> {
  const adresses = await comptes(admin, numero.liste);
  const lignes = [...adresses].map((email) => ({ liste: numero.liste, email, source: "compte", statut: "inscrit" }));
  for (let i = 0; i < lignes.length; i += 500) {
    const { error } = await admin.from("newsletter_abonnes")
      .upsert(lignes.slice(i, i + 500), { onConflict: "liste,email", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  const [abonnes, envois] = await Promise.all([
    tout<Abonne>((a, b) => admin.from("newsletter_abonnes").select("id, email, source").eq("liste", numero.liste).eq("statut", "inscrit").order("id").range(a, b)),
    tout<{ abonne_id: string }>((a, b) => admin.from("newsletter_envois").select("abonne_id").eq("numero", numero.id).order("id").range(a, b)),
  ]);
  const recu = new Set(envois.map((e) => e.abonne_id));
  return abonnes.filter((a) => !recu.has(a.id) && (a.source !== "compte" || adresses.has(a.email)));
}

// Demandes ouvertes au jour de l'envoi. Le département 99 est celui des comptes de démonstration.
export async function contexte(admin: Admin): Promise<Contexte> {
  const aujourdhui = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const { data, error } = await admin.from("demandes")
    .select("id, depart_departement, passagers, motif, type_trajet, date_aller, date_retour")
    .eq("statut", "ouverte").eq("mode", "devis").neq("depart_departement", "99").gt("date_aller", aujourdhui).limit(1000);
  if (error) throw new Error(error.message);
  const demandes = (data ?? []) as any[];
  const compte = new Map<string, number>();
  if (demandes.length) {
    const offres = await tout<{ demande_id: string }>((a, b) =>
      admin.from("offres").select("demande_id").in("demande_id", demandes.map((d) => d.id)).order("id").range(a, b));
    for (const o of offres) compte.set(o.demande_id, (compte.get(o.demande_id) ?? 0) + 1);
  }
  return {
    demandes: demandes.map((d) => ({
      departement: d.depart_departement, passagers: d.passagers, motif: d.motif, type_trajet: d.type_trajet,
      date_aller: d.date_aller, date_retour: d.date_retour, offres: compte.get(d.id) ?? 0,
    })),
  };
}

const message = (numero: Numero, c: Contexte, abonneId: string, email: string) => {
  const r = numero.rendu(c, lienDesinscription("newsletter", abonneId));
  return {
    from: CAMPAGNE_FROM, to: email, replyTo: REPLY_TO,
    subject: r.sujet, html: r.html, text: r.texte,
    headers: enTetesDesinscription("newsletter", abonneId),
  };
};

export async function envoyerTest(admin: Admin, numero: Numero, email: string): Promise<string | null> {
  const m = message(numero, await contexte(admin), ID_TEST, email);
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ ...m, subject: `[TEST] ${m.subject}` });
  return error?.message ?? null;
}

export async function envoyerNumero(admin: Admin, numero: Numero): Promise<{ envoyes: number; erreurs: number; reste: number; note?: string }> {
  const cibles = await destinataires(admin, numero);
  const c = await contexte(admin);
  if (numero.liste === "transporteurs" && !c.demandes.length) return { envoyes: 0, erreurs: 0, reste: cibles.length, note: "aucune demande ouverte à présenter" };
  const resend = new Resend(process.env.RESEND_API_KEY);
  const vague = cibles.slice(0, PAR_APPEL);
  let envoyes = 0, erreurs = 0, perdus = 0, note: string | undefined;

  for (let i = 0; i < vague.length; i += 50) {
    const lot = vague.slice(i, i + 50);
    // Les adresses sont réservées avant l'envoi : un double clic ne peut pas envoyer deux fois.
    const { data: reservees, error: refus } = await admin.from("newsletter_envois")
      .upsert(lot.map((a) => ({ numero: numero.id, abonne_id: a.id })), { onConflict: "numero,abonne_id", ignoreDuplicates: true })
      .select("abonne_id");
    if (refus) { note = refus.message; break; }
    const ids = new Set(((reservees ?? []) as any[]).map((r) => r.abonne_id));
    const aEnvoyer = lot.filter((a) => ids.has(a.id));
    if (!aEnvoyer.length) continue;

    const { error } = await resend.batch.send(aEnvoyer.map((a) => message(numero, c, a.id, a.email)));
    if (!error) { envoyes += aEnvoyer.length; continue; }
    erreurs += aEnvoyer.length;
    note = error.message;
    const lignes = admin.from("newsletter_envois");
    const abonnes = aEnvoyer.map((a) => a.id);
    // Refus net de Resend : le lot est libéré et pourra repartir. Coupure réseau : on ne sait pas
    // si les mails sont partis, le lot reste marqué en erreur pour ne pas risquer un doublon.
    if (error.name === "application_error") { perdus += aEnvoyer.length; await lignes.update({ statut: "erreur" }).eq("numero", numero.id).in("abonne_id", abonnes); }
    else await lignes.delete().eq("numero", numero.id).in("abonne_id", abonnes);
    break;
  }
  return { envoyes, erreurs, reste: Math.max(cibles.length - envoyes - perdus, 0), note };
}
