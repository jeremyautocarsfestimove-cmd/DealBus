import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur, dateFuture } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { Trajet, Vide, jour, pluriel } from "../../ui";
import { RepondreProposition } from "../../contre-offre";
import { baisse, enAttente } from "@/lib/contre-offre";

export const metadata = { title: "Mes offres", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUT: Record<string, { label: string; cls: string }> = {
  envoyee: { label: "En attente du client", cls: "bleu" },
  consultee: { label: "Consultée par le client", cls: "bleu" },
  retenue: { label: "Retenue par le client", cls: "vert" },
  non_retenue: { label: "Non retenue", cls: "bleu" },
};

// Écran « Mes offres » du transporteur (maquette validée) : la mission retenue en tête, puis les offres en attente.
/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProOffres({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const [{ data: offres }, { data: nonLus }, { data: propositions }] = await Promise.all([
    supabase.from("offres")
      .select("id, demande_id, statut, prix_ttc, demande:demandes(depart_adresse, arrivee_adresse, date_aller, passagers, statut)")
      .eq("transporteur_id", ctx.user.id).order("created_at", { ascending: false }),
    supabase.from("messages").select("demande_id").eq("transporteur_id", ctx.user.id).neq("auteur_id", ctx.user.id).is("lu_le", null),
    supabase.from("contre_offres").select("id, offre_id, prix_initial, prix_propose, statut, expire_le").eq("transporteur_id", ctx.user.id).eq("statut", "en_attente"),
  ]);
  // Propositions de prix des clients qui attendent une réponse (48 h)
  const aRepondre = new Map(((propositions ?? []) as any[]).filter(enAttente).map((c) => [c.offre_id, c]));
  const avant = (iso: string) => new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const messages = new Map<string, number>();
  for (const m of (nonLus ?? []) as any[]) messages.set(m.demande_id, (messages.get(m.demande_id) ?? 0) + 1);
  const O = (offres ?? []) as any[];
  const enCours = (o: any) => o.statut === "retenue" ? dateFuture(o.demande?.date_aller) : ["envoyee", "consultee"].includes(o.statut) && ["ouverte", "selection"].includes(o.demande?.statut ?? "ouverte") && dateFuture(o.demande?.date_aller);
  const actives = O.filter(enCours).sort((a, b) => Number(aRepondre.has(b.id)) - Number(aRepondre.has(a.id)) || Number(b.statut === "retenue") - Number(a.statut === "retenue"));
  const passees = O.filter((o) => !enCours(o));
  const voirPassees = vue === "passees";

  return (
    <>
      <div className="titre-page"><h1>Mes offres</h1></div>
      <main className="corps">
        <div className="onglets">
          <Link href="/app/pro/offres" className={voirPassees ? "" : "on"}>En cours · {actives.length}</Link>
          <Link href="/app/pro/offres?vue=passees" className={voirPassees ? "on" : ""}>Passées · {passees.length}</Link>
        </div>
        {(voirPassees ? passees : actives).map((o) => {
          const s = STATUT[o.statut] ?? { label: o.statut, cls: "bleu" };
          const retenue = o.statut === "retenue" && !voirPassees;
          const n = messages.get(o.demande_id) ?? 0;
          const c = voirPassees ? null : aRepondre.get(o.id);
          if (c) return (
            <section key={o.id} className="bloc fort">
              <Link href={`/app/pro/offre/${o.demande_id}`} className="lien-bloc">
                <div className="ligne"><span className="pu or">Le client propose son prix</span><span className="px">{euros(Number(c.prix_propose))}</span></div>
                <Trajet de={o.demande?.depart_adresse ?? ""} vers={o.demande?.arrivee_adresse ?? ""} />
                <span className="s">{jour(o.demande?.date_aller)} · {pluriel(o.demande?.passagers ?? 0, "passager")}</span>
              </Link>
              <span className="s">Votre offre est à {euros(Number(c.prix_initial))}, soit {String(baisse(Number(c.prix_initial), Number(c.prix_propose))).replace(".", ",")} % de moins. Le client est engagé à ce prix. Répondez avant {avant(c.expire_le)}.</span>
              <RepondreProposition id={c.id} prix={Number(c.prix_propose)} />
            </section>
          );
          return (
            <Link key={o.id} href={`/app/pro/offre/${o.demande_id}`} className={`bloc ${retenue ? "fort" : ""}`}>
              <div className="ligne"><span className={`pu ${s.cls}`}>{s.label}</span><span className="px">{euros(Number(o.prix_ttc))}</span></div>
              <Trajet de={o.demande?.depart_adresse ?? ""} vers={o.demande?.arrivee_adresse ?? ""} />
              <span className="s">{jour(o.demande?.date_aller)} · {pluriel(o.demande?.passagers ?? 0, "passager")}{retenue ? " · mission à venir" : ""}</span>
              {retenue && <span className="btn">Voir la mission</span>}
              {n > 0 && <span className="petit">{pluriel(n, "message")} du client</span>}
            </Link>
          );
        })}
        {!voirPassees && !actives.length && <Vide titre="Aucune offre en cours" texte="Répondez à une demande : votre offre apparaît ici avec la réponse du client." href="/app/pro" bouton="Voir les demandes" />}
        {voirPassees && !passees.length && <p className="s c">Aucune offre passée.</p>}
      </main>
    </>
  );
}
