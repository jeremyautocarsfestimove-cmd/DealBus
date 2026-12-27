import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Suppression de son compte par un client, depuis l'appli ou le site (exigée par l'App Store et Google Play).
// - Refusée tant qu'une réservation est à venir : elle engage un transporteur.
// - Les demandes ouvertes sont annulées, les alertes et appareils retirés.
// - Le compte est supprimé. S'il porte un historique à conserver (réservations passées, paiements),
//   il est anonymisé et bloqué à la place, comme le fait déjà l'administration pour un transporteur.
// Un transporteur passe par la demande de suppression de sa fiche entreprise.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const { confirmation } = (await req.json().catch(() => ({}))) as { confirmation?: string };
  if (confirmation !== "SUPPRIMER") return NextResponse.json({ error: "Confirmation manquante" }, { status: 400 });

  const admin = createAdminClient();
  const { data: profil } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profil?.role === "admin") return NextResponse.json({ error: "Un compte administrateur ne se supprime pas ici." }, { status: 403 });
  if (profil?.role === "transporteur") {
    return NextResponse.json({ error: "Pour un compte transporteur, la suppression se demande dans Mon entreprise.", lien: "/pro/profil" }, { status: 409 });
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const { data: missions } = await admin.from("missions").select("id, demande:demandes(date_aller)").eq("client_id", user.id).eq("statut", "a_venir");
  const aVenir = ((missions ?? []) as any[]).filter((m) => !m.demande?.date_aller || String(m.demande.date_aller) >= aujourdhui);
  if (aVenir.length) {
    return NextResponse.json({ error: "Vous avez une réservation à venir. Annulez-la ou attendez la fin du voyage avant de supprimer votre compte.", lien: "/app/demandes" }, { status: 409 });
  }

  try {
    // Réservations de retours à vide encore en attente : on libère le trajet du transporteur
    const { data: resas } = await admin.from("reservations_retour").select("id, retour_id").eq("client_id", user.id).in("statut", ["en_attente", "a_payer"]);
    if (resas?.length) {
      await admin.from("reservations_retour").delete().in("id", resas.map((r) => r.id));
      await admin.from("retours_vide").update({ statut: "publie" }).in("id", resas.map((r) => r.retour_id)).eq("statut", "demande_recue");
    }
    await admin.from("demandes").update({ statut: "annulee" }).eq("client_id", user.id).eq("statut", "ouverte");
    await admin.from("alertes_retour").delete().eq("client_id", user.id);
    await admin.from("appareils_push").delete().eq("user_id", user.id);

    const { error: suppr } = await admin.auth.admin.deleteUser(user.id);
    if (suppr) {
      const { error: anon } = await admin.from("profiles").update({ nom: "Compte supprimé", telephone: null, email: null }).eq("id", user.id);
      if (anon) throw anon;
      const { error: ban } = await admin.auth.admin.updateUserById(user.id, { ban_duration: "876000h" });
      if (ban) throw ban;
      return NextResponse.json({ ok: true, mode: "anonymise" });
    }
    return NextResponse.json({ ok: true, mode: "supprime" });
  } catch {
    return NextResponse.json({ error: "La suppression n'a pas abouti. Écrivez-nous depuis l'aide, nous la ferons pour vous." }, { status: 500 });
  }
}
