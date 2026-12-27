// Accès à Stripe par son API HTTP, sans dépendance supplémentaire. SERVEUR UNIQUEMENT.
// Variables d'environnement : STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
import { createHmac, timingSafeEqual } from "crypto";

const API = "https://api.stripe.com/v1";

export const stripeConfigure = () => !!process.env.STRIPE_SECRET_KEY;

/* eslint-disable @typescript-eslint/no-explicit-any */
// Stripe attend du formulaire encodé, avec les objets imbriqués en notation à crochets.
function aplatir(valeur: any, prefixe: string, sortie: URLSearchParams) {
  if (valeur === undefined || valeur === null) return;
  if (Array.isArray(valeur)) valeur.forEach((v, i) => aplatir(v, `${prefixe}[${i}]`, sortie));
  else if (typeof valeur === "object") Object.entries(valeur).forEach(([k, v]) => aplatir(v, prefixe ? `${prefixe}[${k}]` : k, sortie));
  else sortie.append(prefixe, String(valeur));
}

export async function stripe<T = any>(methode: "GET" | "POST" | "DELETE", chemin: string, params?: Record<string, any>): Promise<T> {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) throw new Error("Stripe n'est pas configuré (STRIPE_SECRET_KEY manquante).");
  const corps = new URLSearchParams();
  if (params) aplatir(params, "", corps);
  const url = methode === "GET" && params ? `${API}${chemin}?${corps.toString()}` : `${API}${chemin}`;
  const r = await fetch(url, {
    method: methode,
    headers: { Authorization: `Bearer ${cle}`, ...(methode === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: methode === "POST" ? corps.toString() : undefined,
    cache: "no-store",
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json?.error?.message ?? `Stripe a répondu ${r.status}`);
  return json as T;
}

// Vérifie la signature d'un appel de Stripe (en-tête Stripe-Signature), tolérance 5 minutes.
export function signatureValide(corpsBrut: string, entete: string | null, secret: string | undefined): boolean {
  if (!entete || !secret) return false;
  const parts = Object.fromEntries(entete.split(",").map((p) => p.split("=") as [string, string]).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const attendu = createHmac("sha256", secret).update(`${t}.${corpsBrut}`, "utf8").digest("hex");
  // plusieurs signatures v1 possibles pendant une rotation de secret
  const recues = entete.split(",").map((p) => p.trim()).filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  return recues.some((s) => {
    const a = Buffer.from(s, "hex"), b = Buffer.from(attendu, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

// Taux de TVA à 20 % (France), hors taxes, pour l'abonnement. Créé une fois puis réutilisé.
let tauxTvaId: string | null = null;
export async function tauxTva20(): Promise<string> {
  if (tauxTvaId) return tauxTvaId;
  const liste = await stripe("GET", "/tax_rates", { active: true, limit: 100 });
  const existant = (liste.data ?? []).find((t: any) => t.percentage === 20 && t.inclusive === false && t.country === "FR");
  if (existant) return (tauxTvaId = existant.id);
  const cree = await stripe("POST", "/tax_rates", { display_name: "TVA", percentage: 20, inclusive: false, country: "FR", description: "TVA France 20 %" });
  return (tauxTvaId = cree.id);
}
