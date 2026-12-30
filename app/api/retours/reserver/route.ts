import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calcItineraire, geocode } from "@/lib/itineraire";
import { ecartAuTrace } from "@/lib/perimetre";

// Réserver un retour à vide. Le client peut demander une prise en charge ou une dépose en chemin :
// le serveur vérifie que le lieu tient dans le périmètre fixé par le transporteur.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as { retour_id?: string; prise_en_charge?: string; depose?: string };
  const prise = (b.prise_en_charge ?? "").trim().slice(0, 200), depose = (b.depose ?? "").trim().slice(0, 200);
  if (!b.retour_id) return NextResponse.json({ error: "Trajet manquant" }, { status: 400 });

  const admin = createAdminClient();
  const { data: retour } = await admin.from("retours_vide")
    .select("id, statut, transporteur_id, depart_adresse, arrivee_adresse, date_dispo, perimetre_km").eq("id", b.retour_id).maybeSingle();
  if (!retour || !["publie", "demande_recue"].includes(retour.statut) || retour.date_dispo < new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: "Ce trajet n'est plus disponible." }, { status: 409 });
  }
  if (retour.transporteur_id === user.id) return NextResponse.json({ error: "C'est votre propre trajet." }, { status: 400 });

  // Une seule demande à la fois : le trajet est tenu pour le premier groupe, le temps que le transporteur réponde
  const { data: autres } = await admin.from("reservations_retour").select("id").eq("retour_id", retour.id).neq("client_id", user.id).in("statut", ["en_attente", "a_payer"]).limit(1);
  if (autres?.length) return NextResponse.json({ error: "Un autre groupe a déjà demandé ce trajet. Il redevient disponible si le transporteur ne le retient pas." }, { status: 409 });

  let ecart: number | null = null;
  if (prise || depose) {
    const max = Number(retour.perimetre_km ?? 0);
    if (!max) return NextResponse.json({ error: "Ce transporteur ne propose pas d'autre lieu sur ce trajet." }, { status: 400 });
    const [route, pPrise, pDepose] = await Promise.all([
      calcItineraire(retour.depart_adresse, retour.arrivee_adresse),
      prise ? geocode(prise) : Promise.resolve(null),
      depose ? geocode(depose) : Promise.resolve(null),
    ]);
    if (!route?.geometry?.length) return NextResponse.json({ error: "Le trajet n'a pas pu être vérifié. Réessayez dans un instant." }, { status: 503 });
    if ((prise && !pPrise) || (depose && !pDepose)) return NextResponse.json({ error: "Adresse introuvable. Choisissez-la dans la liste proposée." }, { status: 422 });
    const a = pPrise ? ecartAuTrace(route.geometry, pPrise) : null;
    const d = pDepose ? ecartAuTrace(route.geometry, pDepose) : null;
    const trop = (nom: string, km: number) => `${nom} : ce lieu est à ${Math.ceil(km)} km du trajet, le transporteur accepte ${max} km au plus.`;
    if (a && a.km > max) return NextResponse.json({ error: trop("Prise en charge", a.km) }, { status: 422 });
    if (d && d.km > max) return NextResponse.json({ error: trop("Dépose", d.km) }, { status: 422 });
    if (a && d && a.rang >= d.rang) return NextResponse.json({ error: "La dépose doit se trouver après la prise en charge, dans le sens du trajet." }, { status: 422 });
    ecart = Math.ceil(Math.max(a?.km ?? 0, d?.km ?? 0));
  }

  const lieux = { prise_en_charge: prise || null, depose: depose || null, ecart_km: ecart };
  const { data: deja } = await admin.from("reservations_retour").select("id, statut").eq("retour_id", retour.id).eq("client_id", user.id).maybeSingle();
  if (deja && !["refusee", "annulee"].includes(deja.statut)) return NextResponse.json({ ok: true, id: deja.id, statut: deja.statut });
  const { data: resa, error } = deja
    ? await admin.from("reservations_retour").update({ statut: "en_attente", ...lieux }).eq("id", deja.id).select("id").single()
    : await admin.from("reservations_retour").insert({ retour_id: retour.id, client_id: user.id, ...lieux }).select("id").single();
  if (error || !resa) return NextResponse.json({ error: "Ce trajet n'est plus disponible." }, { status: 409 });
  await admin.from("retours_vide").update({ statut: "demande_recue" }).eq("id", retour.id).eq("statut", "publie");
  return NextResponse.json({ ok: true, id: resa.id, statut: "en_attente" });
}
