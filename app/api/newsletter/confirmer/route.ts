import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifierConfirmation } from "@/lib/desinscription";

// Seul un POST confirme : un antivirus qui ouvre le lien n'inscrit personne.
export async function POST(req: Request) {
  const u = new URL(req.url);
  const id = verifierConfirmation(u.searchParams.get("i"), u.searchParams.get("k"));
  if (!id) return NextResponse.json({ error: "lien invalide" }, { status: 400 });
  const admin = createAdminClient();
  // « en_attente » seulement : un ancien lien ne réinscrit pas quelqu'un qui s'est désinscrit depuis.
  const { error } = await admin.from("newsletter_abonnes")
    .update({ statut: "inscrit", confirme_le: new Date().toISOString() }).eq("id", id).eq("statut", "en_attente");
  if (error) return NextResponse.json({ error: "confirmation impossible pour le moment" }, { status: 500 });
  const { data } = await admin.from("newsletter_abonnes").select("statut").eq("id", id).maybeSingle();
  if (data?.statut !== "inscrit") return NextResponse.json({ error: "lien expiré" }, { status: 410 });
  return NextResponse.json({ ok: true });
}
