import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailHtml } from "@/lib/email";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";
import { lienConfirmation } from "@/lib/desinscription";
import { EMAIL_RE } from "@/lib/newsletter-envoi";

const INDISPONIBLE = "L'inscription n'est pas disponible pour le moment. Réessayez plus tard.";
const MAX_PAR_HEURE = 60; // au-delà, c'est un robot

// Inscription à la newsletter clients. L'adresse n'est active qu'après un clic
// dans le mail de confirmation. La réponse est la même que l'adresse soit déjà
// inscrite ou non, pour ne pas révéler qui est abonné.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.site) return NextResponse.json({ ok: true }); // champ piège rempli par un robot
  const email = String(body.email ?? "").trim().toLowerCase();
  if (email.length > 200 || !EMAIL_RE.test(email)) return NextResponse.json({ error: "Cette adresse e-mail n'est pas valide." }, { status: 400 });

  const admin = createAdminClient();
  const { data: abonne, error } = await admin.from("newsletter_abonnes")
    .select("id, statut, confirmation_envoyee_le").eq("liste", "clients").eq("email", email).maybeSingle();
  if (error || !process.env.RESEND_API_KEY) return NextResponse.json({ error: INDISPONIBLE }, { status: 503 });
  if (abonne?.statut === "inscrit") return NextResponse.json({ ok: true });
  // Un seul mail de confirmation toutes les 10 minutes par adresse
  if (abonne?.confirmation_envoyee_le && Date.now() - new Date(abonne.confirmation_envoyee_le).getTime() < 600_000) return NextResponse.json({ ok: true });

  const { count } = await admin.from("newsletter_abonnes").select("id", { count: "exact", head: true })
    .gte("confirmation_envoyee_le", new Date(Date.now() - 3_600_000).toISOString());
  if ((count ?? 0) >= MAX_PAR_HEURE) return NextResponse.json({ error: INDISPONIBLE }, { status: 429 });

  const { data: ligne, error: refus } = await admin.from("newsletter_abonnes")
    .upsert({ liste: "clients", email, source: "site", statut: "en_attente", confirmation_envoyee_le: new Date().toISOString(), confirme_le: null }, { onConflict: "liste,email" })
    .select("id").single();
  if (refus || !ligne) return NextResponse.json({ error: INDISPONIBLE }, { status: 503 });

  const lien = lienConfirmation(ligne.id);
  const { error: erreurMail } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: NOTIF_FROM, to: email, replyTo: REPLY_TO,
    subject: "Confirmez votre inscription à la newsletter DealBus",
    text: `Bonjour,\n\nPour recevoir une idée de sortie en car par mois, confirmez votre adresse : ${lien}\n\nSi vous n'avez rien demandé, ignorez ce mail. Vous ne recevrez rien d'autre.`,
    html: emailHtml({
      titre: "Confirmez votre inscription",
      paragraphes: ["Bonjour,", "Pour recevoir une idée de sortie en car par mois, il reste à confirmer votre adresse."],
      cta: { label: "Confirmer mon adresse", url: lien.replace("&", "&amp;") },
      note: "Si vous n'avez rien demandé, ignorez ce mail. Vous ne recevrez rien d'autre.",
    }),
  });
  if (erreurMail) {
    await admin.from("newsletter_abonnes").update({ confirmation_envoyee_le: null }).eq("id", ligne.id);
    return NextResponse.json({ error: INDISPONIBLE }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
