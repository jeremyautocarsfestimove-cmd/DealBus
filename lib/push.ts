import { createSign } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

// Notifications de l'appli, envoyées par Firebase Cloud Messaging (API HTTP v1, sans bibliothèque).
// Sans la variable FIREBASE_SERVICE_ACCOUNT (le fichier JSON du compte de service), rien n'est envoyé.
// Une notification ne doit jamais faire échouer l'action qui la déclenche : tout est rattrapé ici.

type Compte = { client_email: string; private_key: string; project_id: string };
let jeton: { valeur: string; expire: number } | null = null;

function compteService(): Compte | null {
  try {
    const c = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? "");
    return c?.client_email && c?.private_key && c?.project_id ? c : null;
  } catch { return null; }
}
export const pushConfigure = () => !!compteService();

const b64 = (x: string | Buffer) => Buffer.from(x).toString("base64url");

async function acces(c: Compte): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  if (jeton && jeton.expire > now + 60) return jeton.valeur;
  const corps = `${b64(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64(JSON.stringify({
    iss: c.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }))}`;
  const signature = createSign("RSA-SHA256").update(corps).sign(c.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${corps}.${signature}` }),
  });
  if (!r.ok) return null;
  const d = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!d.access_token) return null;
  jeton = { valeur: d.access_token, expire: now + (d.expires_in ?? 3600) };
  return jeton.valeur;
}

export type Push = { titre: string; corps: string; lien?: string };

// Envoie une notification aux comptes donnés : elle est gardée pour la cloche de l'appli, puis poussée sur leurs téléphones.
// Renvoie le nombre d'envois réussis vers des téléphones.
export async function envoyerPush(userIds: (string | null | undefined)[], push: Push): Promise<number> {
  try {
    const ids = [...new Set(userIds.filter((x): x is string => !!x))];
    if (!ids.length) return 0;
    const admin = createAdminClient();
    // La notification est d'abord gardée pour la cloche de l'appli, même si aucun téléphone n'est enregistré
    try { await admin.from("notifications").insert(ids.map((user_id) => ({ user_id, titre: push.titre, corps: push.corps, lien: push.lien ?? null }))); } catch { /* table absente : l'envoi continue */ }
    const c = compteService();
    if (!c) return 0;
    const { data: appareils } = await admin.from("appareils_push").select("id, cible, type").in("user_id", ids);
    if (!appareils?.length) return 0;
    const bearer = await acces(c);
    if (!bearer) return 0;

    let envoyes = 0;
    await Promise.all(appareils.map(async (a) => {
      try {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${c.project_id}/messages:send`, {
          method: "POST",
          headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: {
              [a.type === "token" ? "token" : "fid"]: a.cible,
              notification: { title: push.titre, body: push.corps },
              data: { lien: push.lien ?? "/app" },
              android: { priority: "HIGH" },
              apns: { payload: { aps: { sound: "default" } } },
            },
          }),
        });
        if (r.ok) { envoyes += 1; return; }
        // Appareil désinstallé ou identifiant périmé : on le retire
        if (r.status === 404 || r.status === 400) {
          const t = await r.text();
          if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(t)) await admin.from("appareils_push").delete().eq("id", a.id);
        }
      } catch { /* un appareil en échec n'empêche pas les autres */ }
    }));
    return envoyes;
  } catch { return 0; }
}

// Notification aux comptes administrateurs (appli, côté admin). Jamais bloquant.
// `sauf` : compte à ne pas prévenir (l'administrateur à l'origine de l'action).
export async function envoyerPushAdmins(push: Push, sauf?: string | null): Promise<number> {
  try {
    const { data } = await createAdminClient().from("profiles").select("id").eq("role", "admin");
    return await envoyerPush((data ?? []).map((a: { id: string }) => a.id).filter((id) => id !== sauf), push);
  } catch { return 0; }
}

// Trajet court pour une notification : « Mantes-la-Jolie → Poitiers »
const commune = (a?: string | null) => { const m = String(a ?? "").match(/\b\d{5}\s+([^,]+)/); return (m ? m[1] : String(a ?? "").split(",")[0]).trim(); };
export const trajetCourt = (de?: string | null, vers?: string | null) => `${commune(de)} → ${commune(vers)}`;
export const eurosPush = (n: number) => `${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;
