import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Cloche de l'appli : les notifications du compte connecté. Chaque compte ne voit que les siennes (règles de la base).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ liste: [], nonLues: 0 });
  const [{ data }, { count }] = await Promise.all([
    supabase.from("notifications").select("id, titre, corps, lien, lu_le, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("lu_le", null),
  ]);
  return NextResponse.json({ liste: data ?? [], nonLues: count ?? 0 });
}

// Marque une notification comme lue ({ id }), ou toutes ({ tout: true }).
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; tout?: boolean };
  if (!b.id && !b.tout) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const q = supabase.from("notifications").update({ lu_le: new Date().toISOString() }).eq("user_id", user.id).is("lu_le", null);
  const { error } = await (b.tout ? q : q.eq("id", b.id!));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// Supprime une notification ({ id }), ou toutes ({ tout: true }). Chaque compte ne supprime que les siennes.
export async function DELETE(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; tout?: boolean };
  if (!b.id && !b.tout) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const q = supabase.from("notifications").delete().eq("user_id", user.id);
  const { error } = await (b.tout ? q : q.eq("id", b.id!));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
