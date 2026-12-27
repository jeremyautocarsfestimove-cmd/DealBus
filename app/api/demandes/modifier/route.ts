import { NextResponse } from "next/server";
import { departementDepuisAdresse } from "@/lib/departement";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { envoyerPushAdmins, trajetCourt } from "@/lib/push";
import { calcItineraire } from "@/lib/itineraire";
import { envoyer, echap, url } from "@/lib/annulations";

// Modification ou clôture d'une demande par son client.
// Règle : modifiable tant qu'aucune offre n'a été reçue ; après, impossible.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { action?: "modifier" | "clore" | "annuler"; demande_id?: string; motif?: string; champs?: Record<string, unknown> };
  if (!body.demande_id) return NextResponse.json({ error: "demande_id requis" }, { status: 400 });

  const admin = createAdminClient();
  const { data: d } = await admin.from("demandes").select("id, numero, client_id, statut, depart_adresse, arrivee_adresse, annulation_demandee_at, annulation_decision").eq("id", body.demande_id).maybeSingle();
  if (!d) return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
  if (d.client_id !== user.id) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  if (d.statut !== "ouverte") return NextResponse.json({ error: "Cette demande n'est plus ouverte" }, { status: 409 });

  const { count: nbOffres } = await admin.from("offres").select("id", { count: "exact", head: true }).eq("demande_id", d.id);

  // Sans offre : clôture libre (rien n'est engagé)
  if (body.action === "clore") {
    if ((nbOffres ?? 0) > 0) {
      return NextResponse.json({ error: "Des offres ont été reçues : l'annulation doit être motivée et validée par DealBus." }, { status: 409 });
    }
    await admin.from("demandes").update({ statut: "expiree" }).eq("id", d.id);
    return NextResponse.json({ ok: true });
  }

  // Avec offres : demande d'annulation motivée, validée par DealBus
  if (body.action === "annuler") {
    const motif = String(body.motif ?? "").trim();
    if (motif.length < 10) return NextResponse.json({ error: "Expliquez le motif de l'annulation (10 caractères minimum)" }, { status: 400 });
    if (d.annulation_demandee_at && !d.annulation_decision) return NextResponse.json({ error: "Une demande d'annulation est déjà en cours d'examen" }, { status: 409 });
    await admin.from("demandes").update({
      annulation_motif: motif, annulation_demandee_at: new Date().toISOString(), annulation_decision: null, annulation_decidee_at: null,
    }).eq("id", d.id);
    await envoyerPushAdmins({ titre: "Annulation demandée", corps: `Demande n° ${d.numero}, ${trajetCourt(d.depart_adresse, d.arrivee_adresse)} : « ${motif.slice(0, 100)} »`, lien: "/app/admin/litiges" });
    const { data: admins } = await admin.from("profiles").select("email").eq("role", "admin").not("email", "is", null);
    await envoyer((admins ?? []).map((a: { email: string }) => a.email).filter(Boolean),
      `⚠️ Demande d'annulation (client) — #${d.numero}`, "Demande d'annulation à traiter",
      [`Le client demande l'annulation de sa demande <strong>#${d.numero} ${echap(d.depart_adresse)} → ${echap(d.arrivee_adresse)}</strong>, qui a reçu ${nbOffres} offre${(nbOffres ?? 0) > 1 ? "s" : ""}.`,
       `<strong>Motif :</strong> « ${echap(motif)} »`],
      { label: "Valider ou refuser", url: url("/admin/litiges") });
    return NextResponse.json({ ok: true, en_attente: true });
  }

  if ((nbOffres ?? 0) > 0) {
    return NextResponse.json({ error: "Des offres ont déjà été reçues : la demande ne peut plus être modifiée. Clôturez-la et déposez-en une nouvelle." }, { status: 409 });
  }

  // Champs autorisés à la modification
  const c = body.champs ?? {};
  const autorises = ["type_trajet", "depart_adresse", "depart_departement", "arrivee_adresse", "date_aller", "heure_aller", "heure_arrivee",
    "date_retour", "heure_retour", "passagers", "vehicule_utilise_sur_place", "sur_place_repondu", "organisme", "motif", "equipements",
    "budget", "precisions", "completude"] as const;
  const maj: Record<string, unknown> = {};
  for (const k of autorises) if (k in c) maj[k] = c[k];
  if (!maj.depart_adresse || !maj.arrivee_adresse || !maj.date_aller || !(Number(maj.passagers) > 0)) {
    return NextResponse.json({ error: "Trajet, date et passagers sont obligatoires" }, { status: 400 });
  }
  if (maj.depart_adresse !== d.depart_adresse || maj.arrivee_adresse !== d.arrivee_adresse) {
    const itin = await calcItineraire(String(maj.depart_adresse), String(maj.arrivee_adresse));
    maj.distance_km = itin?.km ?? null;
  }
  if (!maj.depart_departement) {
    maj.depart_departement = await departementDepuisAdresse(String(maj.depart_adresse)).catch(() => "");
  }
  const { error } = await admin.from("demandes").update(maj).eq("id", d.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
