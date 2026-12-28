import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ID_TEST, lienDesinscription } from "@/lib/desinscription";
import { NUMEROS, SITE } from "@/lib/newsletter";
import { contexte, destinataires, EMAIL_RE, envoyerNumero, envoyerTest } from "@/lib/newsletter-envoi";

export const maxDuration = 60;

async function estAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  return me?.role === "admin";
}
const interdit = () => NextResponse.json({ error: "réservé à l'administration" }, { status: 403 });

export async function GET(req: Request) {
  if (!(await estAdmin())) return interdit();
  const admin = createAdminClient();
  const u = new URL(req.url);

  // ?preview=numéro : le mail tel qu'il partirait maintenant
  const apercu = u.searchParams.get("preview");
  if (apercu) {
    const numero = NUMEROS.find((n) => n.id === apercu);
    if (!numero) return NextResponse.json({ error: "numéro inconnu" }, { status: 404 });
    const { html } = numero.rendu(await contexte(admin), lienDesinscription("newsletter", ID_TEST));
    // Images prises sur l'adresse courante, pour que l'aperçu marche aussi avant la mise en ligne
    return new Response(html.replaceAll(`${SITE}/img/`, `${u.origin}/img/`), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }

  const { error } = await admin.from("newsletter_abonnes").select("id").limit(1);
  if (error) return NextResponse.json({ ok: true, installe: false });
  try {
    const c = await contexte(admin);
    const numeros = [];
    for (const n of NUMEROS) {
      const restants = (await destinataires(admin, n)).length;
      const { data, count } = await admin.from("newsletter_envois").select("created_at", { count: "exact" })
        .eq("numero", n.id).eq("statut", "envoye").order("created_at", { ascending: false }).limit(1);
      numeros.push({ id: n.id, titre: n.titre, prevu: n.prevu, sujet: n.rendu(c, "").sujet, restants, envoyes: count ?? 0, dernier: data?.[0]?.created_at ?? null });
    }
    const compter = async (liste: string, statut: string) =>
      (await admin.from("newsletter_abonnes").select("id", { count: "exact", head: true }).eq("liste", liste).eq("statut", statut)).count ?? 0;
    const [clients, transporteurs, attente, stopC, stopT] = await Promise.all([
      compter("clients", "inscrit"), compter("transporteurs", "inscrit"), compter("clients", "en_attente"), compter("clients", "stop"), compter("transporteurs", "stop"),
    ]);
    return NextResponse.json({ ok: true, installe: true, abonnes: { clients, transporteurs, attente, stop: stopC + stopT }, numeros });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!(await estAdmin())) return interdit();
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "RESEND_API_KEY non configurée" }, { status: 500 });
  const body = await req.json().catch(() => ({}));
  const numero = NUMEROS.find((n) => n.id === body.numero);
  if (!numero) return NextResponse.json({ error: "numéro inconnu" }, { status: 404 });
  const admin = createAdminClient();
  try {
    if (body.action === "test") {
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "adresse e-mail invalide" }, { status: 400 });
      const erreur = await envoyerTest(admin, numero, email);
      return erreur ? NextResponse.json({ error: erreur }, { status: 502 }) : NextResponse.json({ ok: true });
    }
    if (body.action === "envoyer") return NextResponse.json({ ok: true, ...(await envoyerNumero(admin, numero)) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
  return NextResponse.json({ error: "action inconnue" }, { status: 400 });
}
