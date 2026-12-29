// Relance d'un client qui a des offres en attente : « Où en êtes-vous ? », avec quatre réponses.
// Les boutons du mail portent un lien signé, le client répond sans se connecter.
import { createHmac, timingSafeEqual } from "crypto";
import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";
import { echap } from "@/lib/annulations";
import { envoyerPush, trajetCourt } from "@/lib/push";

export type Reponse = "choisir" | "trop_cher" | "attend_accord" | "trouve_ailleurs";
export const LIBELLE_REPONSE: Record<Reponse, string> = {
  choisir: "Je veux choisir une offre",
  trop_cher: "C'est trop cher pour nous",
  attend_accord: "J'attends un accord",
  trouve_ailleurs: "J'ai trouvé ailleurs",
};
export const estReponse = (v: unknown): v is Reponse => typeof v === "string" && Object.prototype.hasOwnProperty.call(LIBELLE_REPONSE, v);

const SITE = "https://dealbus.fr";
const secret = () => process.env.DESINSCRIPTION_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const signature = (id: string) => createHmac("sha256", secret()).update(`reponse-client:${id}`).digest("hex").slice(0, 32);

export function verifierReponse(id: unknown, k: unknown): id is string {
  if (typeof id !== "string" || typeof k !== "string" || !secret() || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const a = Buffer.from(signature(id)), b = Buffer.from(k);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const aujourdhuiParis = () => new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
export const euros = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €`.replace(/\u202f/g, "\u00a0");
const jourLong = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

type DemandeMail = { id: string; numero: number; depart_adresse: string; arrivee_adresse: string; date_aller: string };

// ---------- Le mail ----------

export function mailRelance(d: DemandeMail, prix: number[], o: { message?: string; apercu?: boolean; base?: string } = {}) {
  const base = o.base ?? SITE;
  const min = Math.min(...prix), max = Math.max(...prix);
  const n = prix.length;
  const lien = (r: Reponse) => r === "choisir" && !o.apercu
    ? `${base}/mes-demandes/${d.id}`
    : `${base}/reponse?d=${d.id}&k=${signature(d.id)}&r=${r}${o.apercu ? "&apercu=1" : ""}`;
  const offres = n === 1 ? `une offre à ${euros(min)}` : min === max ? `${n} offres à ${euros(min)}` : `${n} offres, de ${euros(min)} à ${euros(max)}`;
  const message = (o.message ?? "").trim();
  const intro = message || `Votre demande a reçu ${offres}. Vous n'avez pas encore choisi, et c'est normal d'avoir besoin de temps. Dites-nous simplement où vous en êtes.`;
  const sujet = `Votre car du ${new Date(`${d.date_aller}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} : où en êtes-vous ?`;
  const ordre: Reponse[] = ["choisir", "trop_cher", "attend_accord", "trouve_ailleurs"];

  const text = `Bonjour,

${intro}

${d.depart_adresse} vers ${d.arrivee_adresse}, ${jourLong(d.date_aller)}
${n} offre${n > 1 ? "s" : ""} en attente

${ordre.map((r) => `${LIBELLE_REPONSE[r]} : ${lien(r)}`).join("\n\n")}

Une question ? Répondez à ce mail, c'est moi qui vous lis.

Jeremy, de DealBus`;

  const bouton = (r: Reponse) => {
    const fort = r === "choisir";
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px;"><tr>
      <td align="center" style="border-radius:12px;background:${fort ? "#E8A63D" : "#FFFFFF"};border:2px solid ${fort ? "#E8A63D" : "#D8DCE1"};">
        <a href="${lien(r).replace(/&/g, "&amp;")}" target="_blank" style="display:block;padding:15px 16px;font-size:16px;font-weight:700;color:#12151B;text-decoration:none;font-family:Arial,Helvetica,sans-serif;">${LIBELLE_REPONSE[r]}</a>
      </td></tr></table>`;
  };
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DealBus</title></head>
<body style="margin:0;padding:0;background:#F1F1F4;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Répondez en un clic, sans vous connecter.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F1F4;"><tr><td align="center" style="padding:20px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:18px;overflow:hidden;">
<tr><td style="padding:20px 26px;"><a href="${SITE}" target="_blank"><img src="${SITE}/img/mail/logo.png" alt="DealBus" width="139" height="28" style="display:block;border:0;font-family:Arial,sans-serif;font-size:20px;font-weight:700;color:#12151B;"></a></td></tr>
<tr><td style="background:#12151B;padding:26px;font-family:Arial,Helvetica,sans-serif;">
  <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;font-weight:700;color:#FFFFFF;">Où en êtes-vous ?</h1>
  <div style="font-size:16px;line-height:1.45;font-weight:700;color:#E8A63D;">${echap(d.depart_adresse)} &rarr; ${echap(d.arrivee_adresse)}</div>
  <div style="font-size:15px;line-height:1.5;color:#D5D7DC;margin-top:4px;">${jourLong(d.date_aller)} · demande n° ${d.numero}</div>
</td></tr>
<tr><td style="padding:26px 26px 14px;font-family:Arial,Helvetica,sans-serif;">
  <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#3A4150;">Bonjour,</p>
  <p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#3A4150;">${echap(intro).replace(/\n/g, "<br>")}</p>
  ${ordre.map(bouton).join("\n  ")}
  <p style="margin:18px 0 16px;font-size:15px;line-height:1.6;color:#3A4150;">Une question ? Répondez à ce mail, c'est moi qui vous lis.</p>
  <p style="margin:0 0 14px;font-size:16px;color:#3A4150;"><strong>Jeremy, de DealBus</strong></p>
</td></tr>
<tr><td style="padding:18px 26px 22px;background:#F6F6F9;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6B7280;">Vous recevez ce mail car vous avez fait une demande de devis sur <a href="${SITE}" style="color:#6B7280;">dealbus.fr</a>.
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:12px 0 0;"><tr>
            <td style="vertical-align:middle;padding-right:12px;"><a href="https://apps.apple.com/fr/app/dealbus/id6852735714" target="_blank"><img src="https://dealbus.fr/img/mail/app-store-fr.png" alt="Télécharger DealBus dans l'App Store" width="120" height="38" style="display:block;border:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#A85D00;"></a></td>
            <td style="vertical-align:middle;font-family:Arial,Helvetica,sans-serif;font-size:11.5px;line-height:1.4;color:#6B7280;">Bientôt disponible<br>sur Google Play</td>
          </tr></table></td></tr>
</table></td></tr></table></body></html>`;
  return { sujet, text, html };
}

// ---------- L'envoi ----------

/* eslint-disable @typescript-eslint/no-explicit-any */
type Admin = SupabaseClient<any, any, any>;

export async function offresEnAttente(admin: Admin, demandeId: string): Promise<number[]> {
  const { data } = await admin.from("offres").select("prix_ttc").eq("demande_id", demandeId).in("statut", ["envoyee", "consultee"]);
  return ((data ?? []) as any[]).map((o) => Number(o.prix_ttc)).sort((a, b) => a - b);
}

export async function envoyerRelanceClient(admin: Admin, demandeId: string, message?: string): Promise<{ offres: number } | { erreur: string; code: number }> {
  const { data: d } = await admin.from("demandes")
    .select("id, numero, client_id, statut, depart_adresse, arrivee_adresse, date_aller, nb_relances").eq("id", demandeId).maybeSingle();
  if (!d) return { erreur: "Demande introuvable", code: 404 };
  if (d.statut !== "ouverte") return { erreur: "La demande n'est plus ouverte", code: 409 };
  const prix = await offresEnAttente(admin, d.id);
  if (!prix.length) return { erreur: "Aucune offre en attente sur cette demande", code: 409 };
  if (!process.env.RESEND_API_KEY) return { erreur: "Envoi d'e-mail indisponible", code: 500 };
  const { data: compte } = await admin.auth.admin.getUserById(d.client_id);
  const email = compte?.user?.email;
  if (!email) return { erreur: "Ce client n'a pas d'adresse e-mail", code: 409 };

  const mail = mailRelance(d as DemandeMail, prix, { message });
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: NOTIF_FROM, replyTo: REPLY_TO, to: email, subject: mail.sujet, text: mail.text, html: mail.html,
  });
  if (error) return { erreur: `Mail non envoyé : ${error.message}`, code: 502 };

  await envoyerPush([d.client_id], { titre: "Où en êtes-vous ?", corps: `${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : ${prix.length > 1 ? `${prix.length} offres attendent` : "une offre attend"} votre réponse, à partir de ${euros(prix[0])}.`, lien: `/app/demandes/${d.id}` });

  // Même message dans la bulle Aide du client
  const { data: conv } = await admin.from("support_conversations")
    .insert({ user_id: d.client_id, demande_id: d.id, sujet: `Relance : où en êtes-vous sur la demande #${d.numero} ?`, ouverte_par: "admin" })
    .select("id").single();
  if (conv) {
    await admin.from("support_messages").insert({
      conversation_id: conv.id, auteur: "admin",
      contenu: (message ?? "").trim() || `Bonjour,\n\nVotre demande #${d.numero} (${d.depart_adresse} → ${d.arrivee_adresse}) a ${prix.length} offre${prix.length > 1 ? "s" : ""} en attente. Où en êtes-vous ? Vous pouvez répondre ici, ou avec les boutons du mail que nous venons de vous envoyer.\n\nJeremy, de DealBus`,
    });
  }
  await admin.from("demandes").update({ relancee_le: new Date().toISOString(), nb_relances: (d.nb_relances ?? 0) + 1 }).eq("id", d.id);
  return { offres: prix.length };
}

// Demandes à relancer d'un coup : offres en attente, départ à venir, pas relancées depuis 7 jours,
// pas de réponse récente. Un client qui a plusieurs demandes ne reçoit qu'un mail (le départ le plus proche).
export async function demandesARelancer(admin: Admin): Promise<string[]> {
  const jour = aujourdhuiParis();
  const semaine = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data: D } = await admin.from("demandes")
    .select("id, client_id, date_aller, relancee_le, annulation_demandee_at, annulation_decision")
    .eq("statut", "ouverte").gt("date_aller", jour).order("date_aller", { ascending: true });
  const demandes = (D ?? []) as any[];
  if (!demandes.length) return [];
  const ids = demandes.map((d) => d.id);
  const [{ data: O }, { data: R, error }] = await Promise.all([
    admin.from("offres").select("demande_id").in("demande_id", ids).in("statut", ["envoyee", "consultee"]),
    admin.from("relance_reponses").select("demande_id, reponse, rappel_le, created_at").in("demande_id", ids).order("created_at", { ascending: false }),
  ]);
  if (error) return [];
  const avecOffre = new Set(((O ?? []) as any[]).map((o) => o.demande_id));
  const derniere = new Map<string, any>();
  for (const r of (R ?? []) as any[]) if (!derniere.has(r.demande_id)) derniere.set(r.demande_id, r);
  const relances = new Set(demandes.filter((d) => d.relancee_le && d.relancee_le > semaine).map((d) => d.client_id));
  const pris = new Set<string>();
  const choix: string[] = [];
  for (const d of demandes) {
    const r = derniere.get(d.id);
    if (!avecOffre.has(d.id) || relances.has(d.client_id) || pris.has(d.client_id)) continue;
    if (d.annulation_demandee_at && !d.annulation_decision) continue;
    if (r && (r.created_at > semaine || (r.reponse === "attend_accord" && r.rappel_le >= jour))) continue;
    pris.add(d.client_id);
    choix.push(d.id);
  }
  return choix;
}

// Résumé d'une réponse, pour l'admin.
export function resumeReponse(r: { reponse: string; budget: number | null; rappel_le: string | null; commentaire: string | null; transporteurs_prevenus: number }) {
  const t = r.reponse === "trop_cher" ? `Trop cher${r.budget ? `, budget ${euros(Number(r.budget))}` : ""}${r.transporteurs_prevenus ? `, ${r.transporteurs_prevenus} transporteur${r.transporteurs_prevenus > 1 ? "s" : ""} prévenu${r.transporteurs_prevenus > 1 ? "s" : ""}` : ""}`
    : r.reponse === "attend_accord" ? `Attend un accord${r.rappel_le ? `, rappel le ${new Date(`${r.rappel_le}T12:00:00`).toLocaleDateString("fr-FR")}` : ""}`
    : "A trouvé ailleurs";
  return `${t}${r.commentaire ? `. « ${r.commentaire} »` : ""}`;
}
