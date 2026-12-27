import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { demandesARelancer, envoyerRelanceClient, mailRelance, offresEnAttente } from "@/lib/reponse-client";

export const maxDuration = 60;

// Relance d'un client qui a des offres en attente : mail « Où en êtes-vous ? » à quatre réponses.

async function verifierAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return me?.role === "admin";
}

// GET ?demande_id=… : aperçu du mail. Ses boutons mènent aux vraies pages, sans rien enregistrer.
export async function GET(req: Request) {
  if (!(await verifierAdmin())) return NextResponse.json({ error: "Accès réservé" }, { status: 403 });
  const u = new URL(req.url);
  const id = u.searchParams.get("demande_id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "demande_id requis" }, { status: 400 });
  const admin = createAdminClient();
  const { data: d } = await admin.from("demandes").select("id, numero, depart_adresse, arrivee_adresse, date_aller").eq("id", id).maybeSingle();
  if (!d) return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
  const prix = await offresEnAttente(admin, id);
  if (!prix.length) return NextResponse.json({ error: "Aucune offre en attente sur cette demande" }, { status: 409 });
  return new Response(mailRelance(d, prix, { apercu: true, base: u.origin }).html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(req: Request) {
  if (!(await verifierAdmin())) return NextResponse.json({ error: "Accès réservé" }, { status: 403 });
  const { demande_id, message, groupe } = (await req.json().catch(() => ({}))) as { demande_id?: string; message?: string; groupe?: boolean };
  const admin = createAdminClient();

  if (groupe === true) {
    const ids = await demandesARelancer(admin);
    let envoyes = 0;
    const erreurs: { mission: string; erreur: string }[] = [];
    for (const id of ids.slice(0, 40)) {
      const r = await envoyerRelanceClient(admin, id);
      if ("erreur" in r) erreurs.push({ mission: `Demande ${id.slice(0, 8)}`, erreur: r.erreur });
      else envoyes++;
      await new Promise((f) => setTimeout(f, 300)); // limite d'envoi de Resend
    }
    return NextResponse.json({ ok: true, envoyes, erreurs });
  }

  if (!demande_id) return NextResponse.json({ error: "demande_id requis" }, { status: 400 });
  const r = await envoyerRelanceClient(admin, demande_id, message);
  if ("erreur" in r) return NextResponse.json({ error: r.erreur }, { status: r.code });
  return NextResponse.json({ ok: true, offres: r.offres });
}
