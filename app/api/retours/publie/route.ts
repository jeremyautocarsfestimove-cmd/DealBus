import { envoyerPush } from "@/lib/push";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailHtml } from "@/lib/email";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";

// Appelée juste après la publication d'un retour à vide par un transporteur :
// prévient par e-mail les clients dont l'alerte correspond au trajet.
// Rapprochement : même département de départ, département d'arrivée si l'alerte en précise un,
// date dans la période, capacité suffisante.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const { retour_id } = (await req.json().catch(() => ({}))) as { retour_id?: string };
  if (!retour_id) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  const admin = createAdminClient();
  const { data: retour } = await admin.from("retours_vide").select("*").eq("id", retour_id).single();
  if (!retour || retour.transporteur_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  if (retour.statut !== "publie" || !retour.depart_departement || retour.depart_departement === "00") {
    return NextResponse.json({ ok: true, prevenus: 0 });
  }

  const { data: alertes, error } = await admin.from("alertes_retour").select("*")
    .eq("active", true)
    .eq("depart_departement", retour.depart_departement)
    .lte("date_debut", retour.date_dispo)
    .gte("date_fin", retour.date_dispo)
    .lte("passagers", retour.places);
  // Table absente (migration pas encore appliquée) ou autre erreur : on ne bloque jamais la publication.
  if (error || !alertes?.length) return NextResponse.json({ ok: true, prevenus: 0 });

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const cibles = (alertes as any[]).filter((a) => !a.arrivee_departement || a.arrivee_departement === retour.arrivee_departement);
  // Notification dans l'appli, en plus de l'e-mail
  if (cibles.length) {
    await envoyerPush(cibles.map((x) => x.client_id), {
      titre: "Un autocar à prix réduit sur votre trajet",
      corps: `${retour.depart_adresse} → ${retour.arrivee_adresse}, le ${new Date(retour.date_dispo).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`,
      lien: "/app/retours",
    });
  }
  if (!cibles.length || !process.env.RESEND_API_KEY) return NextResponse.json({ ok: true, prevenus: 0 });

  const resend = new Resend(process.env.RESEND_API_KEY);
  const jour = new Date(retour.date_dispo).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const prix = Number(retour.prix_fixe).toLocaleString("fr-FR");
  let prevenus = 0;
  for (const a of cibles) {
    try {
      const { data: u } = await admin.auth.admin.getUserById(a.client_id);
      const email = u?.user?.email;
      if (!email) continue;
      await resend.emails.send({
        from: NOTIF_FROM,
        replyTo: REPLY_TO,
        to: email,
        subject: `Un autocar correspond à votre alerte : ${retour.depart_adresse} vers ${retour.arrivee_adresse}`,
        text: `Un transporteur vient de publier un retour à vide ${retour.depart_adresse} vers ${retour.arrivee_adresse}, le ${jour}, jusqu'à ${retour.places} passagers, ${prix} € pour l'autocar entier. Réservez sur https://dealbus.fr/retours`,
        html: emailHtml({
          titre: "Un autocar correspond à votre alerte",
          paragraphes: [
            `Un transporteur vient de publier un retour à vide <strong>${retour.depart_adresse} vers ${retour.arrivee_adresse}</strong>, le ${jour}${retour.heure_apres ? `, départ après ${String(retour.heure_apres).slice(0, 5)}` : ""}.`,
            `L'autocar peut accueillir jusqu'à ${retour.places} passagers. Le premier groupe qui réserve est servi, et le transporteur valide la réservation avant confirmation.`,
          ],
          highlight: { label: "Prix fixe pour l'autocar entier", value: `${prix} €`, detail: "Fixé par le transporteur" },
          cta: { label: "Voir ce trajet", url: "https://dealbus.fr/retours" },
          note: "Vous recevez ce message parce que vous avez créé une alerte sur DealBus. Vous pouvez la supprimer depuis la page des retours à vide.",
        }),
      });
      await admin.from("alertes_retour").update({ notifiee_at: new Date().toISOString() }).eq("id", a.id);
      prevenus++;
    } catch { /* un envoi raté ne bloque pas les autres */ }
  }
  return NextResponse.json({ ok: true, prevenus });
}
