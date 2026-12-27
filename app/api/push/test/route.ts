import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { envoyerPush, pushConfigure } from "@/lib/push";

// Notification d'essai, envoyée aux seuls téléphones de l'administrateur qui la demande.
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const { data: moi } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (moi?.role !== "admin") return NextResponse.json({ error: "Accès réservé" }, { status: 403 });
  if (!pushConfigure()) return NextResponse.json({ error: "Le serveur n'a pas la clé Firebase (FIREBASE_SERVICE_ACCOUNT absente ou illisible)." }, { status: 500 });
  const envoyes = await envoyerPush([user.id], { titre: "DealBus : notification d'essai", corps: "Si vous lisez ceci, les notifications fonctionnent.", lien: "/app/admin/plus" });
  return NextResponse.json({ ok: true, envoyes });
}
