import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { departementDepuisAdresse } from "@/lib/departement";

const MAX_ALERTES = 5;
const estDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

// Créer une alerte « retour à vide »
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const depart = String(b.depart ?? "").trim();
  const arrivee = String(b.arrivee ?? "").trim();
  const passagers = Number(b.passagers);
  if (depart.length < 2 || !estDate(b.date_debut) || !estDate(b.date_fin) || !Number.isInteger(passagers) || passagers < 1 || passagers > 500) {
    return NextResponse.json({ error: "Départ, période et nombre de passagers sont requis." }, { status: 400 });
  }
  const aujourdhui = new Date().toISOString().slice(0, 10);
  if (b.date_fin < b.date_debut || b.date_fin < aujourdhui) {
    return NextResponse.json({ error: "La période doit être à venir, avec une fin après le début." }, { status: 400 });
  }

  // Le département vient de la suggestion cliquée ; sinon on le retrouve à partir du texte saisi.
  const deptDepart = String(b.depart_dept ?? "").trim() || (await departementDepuisAdresse(depart));
  if (!deptDepart) {
    return NextResponse.json({ error: "Choisissez une ville de départ en France dans la liste." }, { status: 400 });
  }
  const deptArrivee = arrivee ? String(b.arrivee_dept ?? "").trim() || (await departementDepuisAdresse(arrivee)) : "";

  const { count } = await supabase.from("alertes_retour").select("id", { count: "exact", head: true })
    .eq("client_id", user.id).eq("active", true).gte("date_fin", aujourdhui);
  if ((count ?? 0) >= MAX_ALERTES) {
    return NextResponse.json({ error: `Vous avez déjà ${MAX_ALERTES} alertes en cours. Supprimez-en une pour en créer une nouvelle.` }, { status: 409 });
  }

  const { data, error } = await supabase.from("alertes_retour").insert({
    client_id: user.id,
    depart_ville: depart,
    depart_departement: deptDepart,
    arrivee_ville: arrivee || null,
    arrivee_departement: deptArrivee || null,
    date_debut: b.date_debut,
    date_fin: b.date_fin,
    passagers,
  }).select("*").single();
  if (error) return NextResponse.json({ error: "L'alerte n'a pas pu être enregistrée. Réessayez dans un instant." }, { status: 500 });
  return NextResponse.json({ ok: true, alerte: data });
}

// Supprimer une de ses alertes
export async function DELETE(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const { error } = await supabase.from("alertes_retour").delete().eq("id", id).eq("client_id", user.id);
  if (error) return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
