import { createAdminClient } from "@/lib/supabase/admin";

export type RetourConfirme = {
  id: string; depart: string; arrivee: string; date_dispo: string; heure_apres: string | null; places: number; prix_fixe: number;
  transporteur: { raison_sociale: string; nom: string; telephone: string; email: string };
  mission_id: string | null; annulation_en_cours: boolean;
};

// Trajets retour à vide confirmés du client, avec les coordonnées du transporteur.
// Lecture côté serveur : seules les réservations validées de ce client sont renvoyées.
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function retoursConfirmes(clientId: string): Promise<RetourConfirme[]> {
  const admin = createAdminClient();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const { data: resas } = await admin.from("reservations_retour")
    .select("prise_en_charge, depose, retour:retours_vide(id, transporteur_id, depart_adresse, arrivee_adresse, date_dispo, heure_apres, places, prix_fixe)")
    .eq("client_id", clientId).eq("statut", "validee");
  const lignes = ((resas ?? []) as any[]).filter((x) => x.retour && x.retour.date_dispo >= aujourdhui);
  if (!lignes.length) return [];
  const ids = [...new Set(lignes.map((x) => x.retour.transporteur_id))];
  const [{ data: fiches }, { data: profils }] = await Promise.all([
    admin.from("transporteurs").select("id, raison_sociale").in("id", ids),
    admin.from("profiles").select("id, nom, telephone, email").in("id", ids),
  ]);
  const { data: missions } = await admin.from("missions").select("id, retour_id, statut, annulation_demandee_at, annulation_decision")
    .eq("client_id", clientId).in("retour_id", lignes.map((x) => x.retour.id));
  const mission = new Map(((missions ?? []) as any[]).map((m) => [m.retour_id, m]));
  const fiche = new Map((fiches ?? []).map((f: any) => [f.id, f])), profil = new Map((profils ?? []).map((p: any) => [p.id, p]));
  return lignes
    .filter((x) => mission.get(x.retour.id)?.statut !== "annulee")
    .map((x) => ({
      mission_id: mission.get(x.retour.id)?.statut === "a_venir" ? mission.get(x.retour.id).id : null,
      annulation_en_cours: !!(mission.get(x.retour.id)?.annulation_demandee_at && !mission.get(x.retour.id)?.annulation_decision),
      id: x.retour.id, depart: x.prise_en_charge ?? x.retour.depart_adresse, arrivee: x.depose ?? x.retour.arrivee_adresse,
      date_dispo: x.retour.date_dispo, heure_apres: x.retour.heure_apres, places: x.retour.places, prix_fixe: Number(x.retour.prix_fixe),
      transporteur: {
        raison_sociale: fiche.get(x.retour.transporteur_id)?.raison_sociale ?? "", nom: profil.get(x.retour.transporteur_id)?.nom ?? "",
        telephone: profil.get(x.retour.transporteur_id)?.telephone ?? "", email: profil.get(x.retour.transporteur_id)?.email ?? "",
      },
    }))
    .sort((a, b) => a.date_dispo.localeCompare(b.date_dispo));
}
