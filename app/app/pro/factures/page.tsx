import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { Trajet, Vide, jour, pluriel } from "../../ui";

export const metadata = { title: "Factures", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUT: Record<string, { label: string; cls: string }> = { emise: { label: "À régler", cls: "or" }, payee: { label: "Payée", cls: "vert" }, annulee: { label: "Annulée", cls: "bleu" } };

// Factures de commission du transporteur.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProFactures() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const { data } = await supabase.from("factures")
    .select("*, mission:missions(id, prix_final, commission_taux, demande:demandes(depart_adresse, arrivee_adresse))")
    .eq("transporteur_id", ctx.user.id).order("emise_le", { ascending: false });
  const F = (data ?? []) as any[];
  const aRegler = F.filter((f) => f.statut === "emise");
  const total = aRegler.reduce((s, f) => s + Number(f.montant_ttc), 0);

  return (
    <main className="corps">
      <section className="bloc fort">
        <span className="s">À régler</span>
        <span className="px grandp">{euros(total)}</span>
        <span className="s">{aRegler.length ? pluriel(aRegler.length, "facture") : "Vous êtes à jour"}</span>
      </section>
      <p className="s">Une facture par mission, émise le lendemain du transport et envoyée par e-mail en PDF. La TVA de 20 % est récupérable.</p>
      {F.map((f) => {
        const d = f.mission?.demande, e = STATUT[f.statut] ?? { label: f.statut, cls: "bleu" };
        const Contenu = (
          <>
            <div className="ligne"><span className={`pu ${e.cls}`}>{e.label}</span><span className="px">{euros(Number(f.montant_ttc))}</span></div>
            {d && <Trajet de={d.depart_adresse} vers={d.arrivee_adresse} />}
            <span className="s">{[f.numero ? `Facture ${f.numero}` : "Facture en cours", f.date_transport ? `transport du ${jour(String(f.date_transport))}` : "", f.mission ? `${Number(f.mission.commission_taux)} % de ${Number(f.mission.prix_final).toLocaleString("fr-FR")} €` : "", `${euros(Number(f.montant_ht))} HT`].filter(Boolean).join(" · ")}</span>
          </>
        );
        return f.mission?.id ? <Link key={f.id} href={`/app/pro/missions/${f.mission.id}`} className="bloc">{Contenu}</Link> : <section key={f.id} className="bloc">{Contenu}</section>;
      })}
      {!F.length && <Vide titre="Aucune facture" texte="La première est émise le lendemain de votre première mission réalisée." />}
      <p className="s">Besoin d&apos;un duplicata ? Écrivez à contact@dealbus.fr.</p>
    </main>
  );
}
