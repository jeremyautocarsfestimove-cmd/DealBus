import { NextResponse } from "next/server";
import { envoyerPush, trajetCourt } from "@/lib/push";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailHtml } from "@/lib/email";
import { NOTIF_FROM, REPLY_TO } from "@/lib/expediteur";
import { FEATURES } from "@/lib/features";
import { calculFrais, euros } from "@/lib/frais";
import { confirmerRetour } from "@/lib/selection";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const { reservation_id, action } = (await req.json()) as {
    reservation_id: string;
    action: "valider" | "refuser";
  };
  if (!reservation_id || !["valider", "refuser"].includes(action)) {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: resa } = await admin
    .from("reservations_retour")
    .select("*, retour:retours_vide(*)")
    .eq("id", reservation_id)
    .single();
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const retour = (resa as any)?.retour;
  if (!resa || !retour) return NextResponse.json({ error: "Réservation introuvable" }, { status: 404 });
  if (retour.transporteur_id !== user.id) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  if (resa.statut !== "en_attente") {
    return NextResponse.json({ error: "Réservation déjà traitée" }, { status: 409 });
  }

  if (action === "refuser") {
    await admin.from("reservations_retour").update({ statut: "refusee" }).eq("id", resa.id);
    await admin.from("retours_vide").update({ statut: "publie" }).eq("id", retour.id);
    await envoyerPush([resa.client_id], { titre: "Trajet non disponible", corps: `${trajetCourt(retour.depart_adresse, retour.arrivee_adresse)} : le transporteur n'a pas pu retenir votre demande.`, lien: "/app/retours" });
    return NextResponse.json({ ok: true });
  }

  // ----- VALIDATION -----
  // Frais de service activés : le transporteur donne son accord, puis le client paie les frais pour confirmer.
  // Le trajet reste bloqué pour ce client pendant ce temps.
  if (FEATURES.fraisService) {
    await admin.from("reservations_retour").update({ statut: "a_payer" }).eq("id", resa.id);
    if (process.env.RESEND_API_KEY) {
      try {
        const { data: clientUser } = await admin.auth.admin.getUserById(resa.client_id);
        const email = clientUser?.user?.email;
        if (email) {
          const f = calculFrais(Number(retour.prix_fixe));
          const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://dealbus.fr";
          await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: NOTIF_FROM,
            replyTo: REPLY_TO,
            to: email,
            subject: "Le transporteur a accepté votre demande de trajet",
            text: `Le transporteur a accepté votre demande sur ${retour.depart_adresse} → ${retour.arrivee_adresse}. Réglez les frais de service (${euros(f.ttc)}) pour confirmer : ${site}/retours`,
            html: emailHtml({
              titre: "Le transporteur a accepté votre demande",
              paragraphes: [
                `Votre demande sur le trajet <strong>${retour.depart_adresse} → ${retour.arrivee_adresse}</strong>, le ${new Date(retour.date_dispo).toLocaleDateString("fr-FR")}, est acceptée.`,
                "Il vous reste à régler les frais de service DealBus pour confirmer la réservation. Le nom et les coordonnées du transporteur vous sont envoyés aussitôt après.",
              ],
              highlight: { label: "Frais de service à régler en ligne", value: euros(f.ttc), detail: `Transport : ${euros(Number(retour.prix_fixe))} à régler au transporteur` },
              cta: { label: "Confirmer ma réservation", url: `${site}/retours` },
            }),
          });
        }
      } catch { /* jamais bloquant */ }
    }
    return NextResponse.json({ ok: true });
  }

  const r = await confirmerRetour(admin, resa.id);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });

  return NextResponse.json({ ok: true });
}
