import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { envoyerPush, trajetCourt } from "@/lib/push";
import { departementDepuisAdresse } from "@/lib/departement";
import { PERIMETRE_MAX } from "@/lib/perimetre";
import { MOTIF_MIN } from "@/lib/motifs";

const ACTIVES = ["en_attente", "a_payer", "validee"];
const estDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Retours à vide : le transporteur modifie son trajet tant qu'aucun client ne l'a demandé, et le supprime avec un motif.
// Le client retire sa demande de réservation avec un motif. Un trajet confirmé passe par l'annulation de la mission.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(b.action ?? ""), retourId = String(b.retour_id ?? "");
  const motif = String(b.motif ?? "").trim().slice(0, 500);
  if (!retourId || !["modifier", "supprimer", "annuler_reservation"].includes(action)) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  const admin = createAdminClient();
  const { data: retour } = await admin.from("retours_vide").select("*, reservations:reservations_retour(id, client_id, statut)").eq("id", retourId).maybeSingle();
  if (!retour) return NextResponse.json({ error: "Trajet introuvable" }, { status: 404 });
  const resas = (retour.reservations ?? []) as { id: string; client_id: string; statut: string }[];
  const trajet = trajetCourt(retour.depart_adresse, retour.arrivee_adresse);

  if (action === "annuler_reservation") {
    const mienne = resas.find((x) => x.client_id === user.id);
    if (!mienne || !["en_attente", "a_payer"].includes(mienne.statut)) return NextResponse.json({ error: "Cette demande ne peut plus être retirée ici." }, { status: 409 });
    if (motif.length < MOTIF_MIN) return NextResponse.json({ error: "Choisissez un motif." }, { status: 400 });
    await admin.from("reservations_retour").update({ statut: "annulee", annulation_motif: motif }).eq("id", mienne.id);
    await admin.from("retours_vide").update({ statut: "publie" }).eq("id", retour.id).eq("statut", "demande_recue");
    await envoyerPush([retour.transporteur_id], { titre: "Demande retirée", corps: `${trajet} : le client a retiré sa demande. Motif : ${motif.slice(0, 90)}`, lien: "/app/pro/retours" });
    return NextResponse.json({ ok: true });
  }

  if (retour.transporteur_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  if (!["publie", "demande_recue"].includes(retour.statut)) {
    return NextResponse.json({ error: retour.statut === "confirme" ? "Ce trajet est réservé : demandez l'annulation de la mission." : "Ce trajet n'est plus en ligne." }, { status: 409 });
  }

  if (action === "supprimer") {
    if (motif.length < MOTIF_MIN) return NextResponse.json({ error: "Choisissez un motif." }, { status: 400 });
    const attente = resas.filter((x) => ["en_attente", "a_payer"].includes(x.statut));
    await admin.from("retours_vide").update({ statut: "annule", annulation_motif: motif, annule_at: new Date().toISOString() }).eq("id", retour.id);
    if (attente.length) {
      await admin.from("reservations_retour").update({ statut: "refusee" }).in("id", attente.map((x) => x.id));
      await envoyerPush(attente.map((x) => x.client_id), { titre: "Trajet retiré", corps: `${trajet} : le transporteur a retiré ce trajet. Motif : ${motif.slice(0, 90)}`, lien: "/app/retours" });
    }
    return NextResponse.json({ ok: true });
  }

  // Modifier : seulement tant qu'aucun client n'a demandé le trajet
  if (resas.some((x) => ACTIVES.includes(x.statut))) return NextResponse.json({ error: "Un client a déjà demandé ce trajet : il ne peut plus être modifié." }, { status: 409 });
  const depart = String(b.depart ?? "").trim(), arrivee = String(b.arrivee ?? "").trim();
  const places = Number(b.places), prix = Number(b.prix), perimetre = Number(b.perimetre ?? 0);
  if (depart.length < 2 || arrivee.length < 2 || !estDate(b.date) || !Number.isInteger(places) || places < 1 || !(prix > 0)
    || !Number.isInteger(perimetre) || perimetre < 0 || perimetre > PERIMETRE_MAX) {
    return NextResponse.json({ error: "Indiquez le trajet, la date, les places et le prix." }, { status: 400 });
  }
  if (b.date < new Date().toISOString().slice(0, 10)) return NextResponse.json({ error: "La date est passée." }, { status: 400 });
  const dept = async (saisi: unknown, adresse: string, ancienne: string, ancien: string) =>
    String(saisi ?? "").trim() || (adresse === ancienne ? ancien : (await departementDepuisAdresse(adresse)) || "00");
  const { error } = await admin.from("retours_vide").update({
    depart_adresse: depart, depart_departement: await dept(b.depart_dept, depart, retour.depart_adresse, retour.depart_departement),
    arrivee_adresse: arrivee, arrivee_departement: await dept(b.arrivee_dept, arrivee, retour.arrivee_adresse, retour.arrivee_departement),
    date_dispo: b.date, heure_apres: typeof b.heure === "string" && /^\d{2}:\d{2}/.test(b.heure) ? b.heure : null,
    places, prix_fixe: prix, perimetre_km: perimetre,
  }).eq("id", retour.id);
  if (error) return NextResponse.json({ error: "Le trajet n'a pas pu être modifié." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
