import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Inscription d'un appareil aux notifications : l'appli envoie son identifiant Firebase après accord de la personne.
// Un appareil n'appartient qu'à un compte : s'il change de compte, l'ancienne ligne est remplacée.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { cible?: string; type?: string; plateforme?: string };
  const cible = String(b.cible ?? "").trim();
  if (cible.length < 8 || cible.length > 4096) return NextResponse.json({ error: "Identifiant d'appareil invalide" }, { status: 400 });
  const type = b.type === "token" ? "token" : "fid";
  const plateforme = b.plateforme === "ios" || b.plateforme === "android" ? b.plateforme : null;
  const { error } = await createAdminClient().from("appareils_push")
    .upsert({ user_id: user.id, cible, type, plateforme, vu_at: new Date().toISOString() }, { onConflict: "cible" });
  if (error) return NextResponse.json({ error: "Enregistrement impossible" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// Retrait d'un appareil (déconnexion ou notifications coupées dans l'appli).
export async function DELETE(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: true });
  const cible = new URL(req.url).searchParams.get("cible");
  const q = supabase.from("appareils_push").delete().eq("user_id", user.id);
  await (cible ? q.eq("cible", cible) : q);
  return NextResponse.json({ ok: true });
}
