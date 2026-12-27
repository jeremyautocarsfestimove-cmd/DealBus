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
  if (!pushConfigure()) {
    // Diagnostic sans rien révéler de la clé : seulement sa forme
    const v = process.env.FIREBASE_SERVICE_ACCOUNT ?? "";
    const t = v.trim();
    let forme = "variable vide ou absente de ce déploiement";
    if (t) {
      let json = false; try { JSON.parse(t); json = true; } catch { /* pas du JSON */ }
      forme = [
        `${t.length} caractères`,
        json ? "JSON lisible" : "JSON illisible",
        t.startsWith("{") ? "commence par {" : t.startsWith("<") ? "ressemble à un fichier .plist" : t.startsWith("-----BEGIN") ? "ressemble à un fichier .p8" : t.startsWith('"') ? "entouré de guillemets" : "ne commence pas par {",
        t.endsWith("}") ? "finit par }" : "ne finit pas par }",
        t.includes("service_account") ? "type compte de service" : "sans la mention service_account",
        t.includes("private_key") ? "clé privée présente" : "clé privée absente",
      ].join(", ");
    }
    return NextResponse.json({ error: `Le serveur ne peut pas lire la clé Firebase (${forme}).` }, { status: 500 });
  }
  const envoyes = await envoyerPush([user.id], { titre: "DealBus : notification d'essai", corps: "Si vous lisez ceci, les notifications fonctionnent.", lien: "/app/admin/plus" });
  return NextResponse.json({ ok: true, envoyes });
}
