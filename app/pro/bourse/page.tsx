import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { contexteTransporteur } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { abonnementBourse, synchroniserDepuisSession } from "@/lib/abonnement";
import { stripeConfigure } from "@/lib/stripe";
import { AbonnerBourse, ActionMission, GererAbonnement, PublierMission } from "./actions";

export const metadata = { title: "Bourse entre confrères — DealBus", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { transfert: "Transfert", journee: "Journée", sejour: "Séjour" };
const eurHt = (n: number) => `${Number(n).toLocaleString("fr-FR")} € HT`;
const jour = (d: string) => new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" });

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function BoursePage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.bourse) redirect("/pro");
  const moi = ctx.user.id;

  // Retour du paiement Stripe : on enregistre l'abonnement sans attendre la notification
  const { session_id } = await searchParams;
  if (session_id && stripeConfigure()) {
    try { await synchroniserDepuisSession(session_id, moi); } catch { /* la notification Stripe prendra le relais */ }
  }
  const abo = await abonnementBourse(moi);

  if (!abo.actif) {
    return (
      <div className="max-w-2xl">
        <h1 className="h-display text-3xl mb-2">Bourse entre confrères</h1>
        <p className="text-[15px] text-[#5b5f68] mb-5">
          Une mission que vous ne pouvez pas assurer ? Publiez-la, un confrère la reprend. Un trou dans votre planning ? Reprenez la mission d&apos;un autre.
          La bourse est réservée aux transporteurs vérifiés et n&apos;est jamais visible des clients.
        </p>
        <div className="card space-y-3">
          <p className="font-semibold">9,99 € HT par mois, sans engagement</p>
          <ul className="text-[14px] text-[#5b5f68] space-y-1.5 list-disc pl-5">
            <li>Publication et reprise de missions sans limite.</li>
            <li>Aucune commission de DealBus sur les missions échangées entre confrères.</li>
            <li>Les demandes de devis et les retours à vide restent accessibles sans abonnement.</li>
          </ul>
          <AbonnerBourse />
        </div>
      </div>
    );
  }

  const admin = createAdminClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [{ data: ouvertes }, { data: miennes }, { data: reprises }] = await Promise.all([
    admin.from("missions_confreres").select("id, type, depart_adresse, depart_departement, arrivee_adresse, date_mission, heure, places, nb_vehicules, prix_ht, precisions")
      .eq("statut", "publiee").neq("auteur_id", moi).gte("date_mission", aujourdhui).order("date_mission", { ascending: true }),
    admin.from("missions_confreres").select("*").eq("auteur_id", moi).neq("statut", "annulee").gte("date_mission", aujourdhui).order("date_mission", { ascending: true }),
    admin.from("missions_confreres").select("*").eq("repreneur_id", moi).gte("date_mission", aujourdhui).order("date_mission", { ascending: true }),
  ]);

  // Coordonnées de l'autre partie, uniquement pour les missions reprises
  const autres = [...new Set([...((miennes ?? []) as any[]).map((m) => m.repreneur_id), ...((reprises ?? []) as any[]).map((m) => m.auteur_id)].filter(Boolean))];
  const fiches = new Map<string, string>();
  if (autres.length) {
    const [{ data: ts }, { data: ps }] = await Promise.all([
      admin.from("transporteurs").select("id, raison_sociale").in("id", autres),
      admin.from("profiles").select("id, nom, telephone, email").in("id", autres),
    ]);
    for (const id of autres) {
      const t = (ts ?? []).find((x: any) => x.id === id), p = (ps ?? []).find((x: any) => x.id === id);
      fiches.set(id, [t?.raison_sociale, p?.nom, p?.telephone, p?.email].filter(Boolean).join(" · "));
    }
  }

  const Ligne = ({ m }: { m: any }) => (
    <>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <p className="font-semibold">{m.depart_adresse} → {m.arrivee_adresse}</p>
        <span className="tag bg-[#FFF4E0] text-[#B26A00]">{eurHt(m.prix_ht)}</span>
      </div>
      <p className="text-[12.5px] text-[#77756F] mt-1">
        {jour(m.date_mission)}{m.heure ? `, ${String(m.heure).slice(0, 5)}` : ""} · {TYPES[m.type] ?? m.type} · {m.nb_vehicules > 1 ? `${m.nb_vehicules} véhicules, ` : ""}{m.places} places
      </p>
      {m.precisions && <p className="text-[13px] mt-2 whitespace-pre-line">{m.precisions}</p>}
    </>
  );

  return (
    <div className="max-w-3xl">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
        <h1 className="h-display text-3xl">Bourse entre confrères</h1>
        <GererAbonnement />
      </div>
      <p className="text-[15px] text-[#5b5f68] mb-5">Réservée aux transporteurs vérifiés, invisible des clients. Aucune commission entre confrères.</p>

      <PublierMission />

      <h2 className="h-display text-xl mb-3">Missions à reprendre</h2>
      <div className="space-y-3 mb-8">
        {((ouvertes ?? []) as any[]).map((m) => (
          <div key={m.id} className="card">
            <Ligne m={m} />
            <p className="text-[12.5px] text-[#77756F] mt-2">Confrère vérifié{m.depart_departement ? ` · départ dans le ${m.depart_departement}` : ""}</p>
            <div className="mt-3 pt-3 border-t border-ligne"><ActionMission id={m.id} action="reprendre" /></div>
          </div>
        ))}
        {!(ouvertes ?? []).length && <p className="text-[14px] text-[#77756F]">Aucune mission à reprendre pour le moment.</p>}
      </div>

      {((reprises ?? []) as any[]).length > 0 && (
        <>
          <h2 className="h-display text-xl mb-3">Missions que j&apos;ai reprises</h2>
          <div className="space-y-3 mb-8">
            {((reprises ?? []) as any[]).map((m) => (
              <div key={m.id} className="card">
                <Ligne m={m} />
                <p className="text-[13.5px] mt-3 pt-3 border-t border-ligne">Confiée par <strong>{fiches.get(m.auteur_id) ?? "un confrère"}</strong></p>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="h-display text-xl mb-3">Mes missions publiées</h2>
      <div className="space-y-3">
        {((miennes ?? []) as any[]).map((m) => (
          <div key={m.id} className="card">
            <Ligne m={m} />
            <p className="text-[13.5px] mt-3 pt-3 border-t border-ligne">
              {m.statut === "reprise"
                ? <>Reprise par <strong>{fiches.get(m.repreneur_id) ?? "un confrère"}</strong></>
                : <>En ligne, en attente d&apos;un confrère. <ActionMission id={m.id} action="retirer" /></>}
            </p>
          </div>
        ))}
        {!(miennes ?? []).length && <p className="text-[14px] text-[#77756F]">Vous n&apos;avez publié aucune mission.</p>}
      </div>
    </div>
  );
}
