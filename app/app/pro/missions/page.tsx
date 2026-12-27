import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contexteTransporteur, ville } from "@/lib/pro";
import { euros } from "@/lib/frais";
import { Ic, Vide } from "../../ui";

export const metadata = { title: "Planning", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Planning du transporteur : le mois en calendrier, avec les missions réservées posées sur leurs jours
// (du départ au retour), puis le détail du jour touché ou de tout le mois.
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T12:00:00Z`);
const plus = (s: string, n: number) => iso(new Date(utc(s).getTime() + n * 86400000));
const jourLong = (s: string) => utc(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const hm = (h?: string | null) => (h ? String(h).slice(0, 5).replace(":", " h ").replace(" h 00", " h") : "");

/* eslint-disable @typescript-eslint/no-explicit-any */
export default async function AppProMissions({ searchParams }: { searchParams: Promise<{ mois?: string; jour?: string; vue?: string }> }) {
  const p = await searchParams;
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide") redirect("/app/pro");
  const supabase = await createClient();
  const { data } = await supabase.from("missions")
    .select("id, statut, source, prix_final, demande:demandes(numero, depart_adresse, arrivee_adresse, date_aller, heure_aller, date_retour, heure_retour, passagers, type_trajet), retour:retours_vide(depart_adresse, arrivee_adresse, date_dispo, heure_apres, places)")
    .eq("transporteur_id", ctx.user.id);

  const aujourdhui = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const toutes = ((data ?? []) as any[]).map((m) => {
    const debut = String(m.demande?.date_aller ?? m.retour?.date_dispo ?? "").slice(0, 10);
    const fin = String(m.demande?.date_retour ?? "").slice(0, 10) || debut;
    return {
      id: m.id as string, statut: m.statut as string, debut, fin: fin < debut ? debut : fin,
      de: ville(m.demande?.depart_adresse ?? m.retour?.depart_adresse ?? ""), vers: ville(m.demande?.arrivee_adresse ?? m.retour?.arrivee_adresse ?? ""),
      heure: hm(m.demande?.heure_aller ?? m.retour?.heure_apres), heureRetour: hm(m.demande?.heure_retour),
      passagers: Number(m.demande?.passagers ?? m.retour?.places ?? 0), prix: Number(m.prix_final), retourVide: m.source === "retour_vide", numero: m.demande?.numero ?? null,
    };
  }).filter((m) => m.debut);
  // Sur le planning : les missions réservées (à venir ou réalisées). Les annulées et les litiges sont à part.
  const validees = toutes.filter((m) => m.statut === "a_venir" || m.statut === "terminee_declaree" || m.statut === "terminee").sort((a, b) => a.debut.localeCompare(b.debut) || a.heure.localeCompare(b.heure));
  const ecartees = toutes.filter((m) => !validees.includes(m)).sort((a, b) => b.debut.localeCompare(a.debut));

  // Mois affiché : celui demandé, sinon celui de la prochaine mission, sinon le mois en cours
  const prochaine = validees.find((m) => m.fin >= aujourdhui);
  const mois = /^\d{4}-\d{2}$/.test(p.mois ?? "") ? p.mois! : (/^\d{4}-\d{2}-\d{2}$/.test(p.jour ?? "") ? p.jour!.slice(0, 7) : (prochaine?.debut ?? aujourdhui).slice(0, 7));
  const [an, mo] = mois.split("-").map(Number);
  const premier = `${mois}-01`;
  const nbJours = new Date(Date.UTC(an, mo, 0)).getUTCDate();
  const dernier = `${mois}-${String(nbJours).padStart(2, "0")}`;
  const decalage = (utc(premier).getUTCDay() + 6) % 7; // lundi en première colonne
  const autre = (n: number) => { const d = new Date(Date.UTC(an, mo - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const jourChoisi = p.jour && p.jour.startsWith(mois) ? p.jour : null;

  const duJour = (j: string) => validees.filter((m) => m.debut <= j && j <= m.fin);
  const duMois = validees.filter((m) => m.debut <= dernier && m.fin >= premier);
  const liste = jourChoisi ? duJour(jourChoisi) : duMois;
  const aVenir = validees.filter((m) => m.fin >= aujourdhui).length;

  const Carte = ({ m }: { m: (typeof validees)[number] }) => (
    <Link href={`/app/pro/missions/${m.id}`} className="bloc fort mission-p">
      <div className="ligne"><span className={`pu ${m.fin < aujourdhui ? "bleu" : "vert"}`}>{m.retourVide ? "Retour à vide" : m.fin < aujourdhui ? "Réalisée" : "Réservée"}</span><span className="px">{euros(m.prix)}</span></div>
      <span className="t">{m.de} <i>→</i> {m.vers}</span>
      <span className="s">
        {m.fin !== m.debut ? `Du ${jourLong(m.debut)}${m.heure ? ` à ${m.heure}` : ""} au ${jourLong(m.fin)}${m.heureRetour ? ` à ${m.heureRetour}` : ""}` : `${jourLong(m.debut)}${m.heure ? `, départ ${m.heure}` : ""}${m.heureRetour ? `, retour ${m.heureRetour}` : ""}`}
      </span>
      <div className="bas-t"><span className="s">{m.passagers} passagers{m.numero ? ` · demande n° ${m.numero}` : ""}</span><Ic n="droite" className="ch2" /></div>
    </Link>
  );

  if (p.vue === "annulees") {
    return (
      <>
      <div className="titre-page"><h1>Annulées et litiges</h1></div>
      <main className="corps">
        <Link href="/app/pro/missions" className="voir">Revenir au planning</Link>
        {ecartees.map((m) => (
          <Link key={m.id} href={`/app/pro/missions/${m.id}`} className="bloc">
            <div className="ligne"><span className={`pu ${m.statut === "litige" ? "or" : "bleu"}`}>{m.statut === "litige" ? "Litige" : "Annulée"}</span><span className="px">{euros(m.prix)}</span></div>
            <span className="t">{m.de} <i>→</i> {m.vers}</span>
            <span className="s">{jourLong(m.debut)} · {m.passagers} passagers</span>
          </Link>
        ))}
        {!ecartees.length && <p className="s c">Aucune mission annulée.</p>}
      </main>
      </>
    );
  }

  return (
    <>
    <div className="titre-page"><h1>Planning</h1></div>
    <main className="corps">
      <div className="plan-t">
        <Link href={`/app/pro/missions?mois=${autre(-1)}`} aria-label="Mois précédent"><Ic n="droite" className="g" /></Link>
        <b>{MOIS[mo - 1]} {an}</b>
        <Link href={`/app/pro/missions?mois=${autre(1)}`} aria-label="Mois suivant"><Ic n="droite" /></Link>
      </div>
      <div className="plan" role="grid" aria-label={`Planning de ${MOIS[mo - 1].toLowerCase()} ${an}`}>
        {["L", "M", "M", "J", "V", "S", "D"].map((j, i) => <span key={i} className="jl" aria-hidden="true">{j}</span>)}
        {Array.from({ length: decalage }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: nbJours }, (_, i) => {
          const j = plus(premier, i);
          const ms = duJour(j);
          // Mission sur plusieurs jours : une bande continue, arrondie au départ et au retour
          const bande = ms.some((m) => m.fin !== m.debut);
          const cls = ["j", j === aujourdhui ? "p-auj" : "", j === jourChoisi ? "p-sel" : "", ms.length ? "p-occ" : "", j < aujourdhui ? "p-passe" : "",
            bande ? "p-bande" : "", ms.some((m) => m.fin !== m.debut && m.debut === j) ? "p-deb" : "", ms.some((m) => m.fin !== m.debut && m.fin === j) ? "p-fin" : ""].filter(Boolean).join(" ");
          return (
            <Link key={j} href={`/app/pro/missions?jour=${j === jourChoisi ? "" : j}${j === jourChoisi ? `&mois=${mois}` : ""}`} className={cls} aria-label={`${jourLong(j)}${ms.length ? `, ${ms.length} mission${ms.length > 1 ? "s" : ""}` : ""}`} aria-current={j === aujourdhui ? "date" : undefined}>
              <b>{i + 1}</b>{ms.length > 0 && <i>{ms.length > 1 ? ms.length : ""}</i>}
            </Link>
          );
        })}
      </div>

      <div className="ligne">
        <h2>{jourChoisi ? jourLong(jourChoisi).replace(/^./, (c) => c.toUpperCase()) : `${MOIS[mo - 1]}, ${duMois.length} mission${duMois.length > 1 ? "s" : ""}`}</h2>
        {jourChoisi ? <Link href={`/app/pro/missions?mois=${mois}`} className="voir">Tout le mois</Link> : mois !== aujourdhui.slice(0, 7) && <Link href={`/app/pro/missions?mois=${aujourdhui.slice(0, 7)}`} className="voir">Aujourd&apos;hui</Link>}
      </div>
      {liste.map((m) => <Carte key={m.id} m={m} />)}
      {!liste.length && (validees.length
        ? <p className="s">{jourChoisi ? "Aucune mission ce jour-là." : "Aucune mission ce mois-ci."}{prochaine && !duMois.includes(prochaine) ? <> Prochaine mission le {jourLong(prochaine.debut)}. <Link href={`/app/pro/missions?mois=${prochaine.debut.slice(0, 7)}`} className="voir">La voir</Link></> : null}</p>
        : <Vide titre="Aucune mission pour l'instant" texte="Dès qu'un client retient votre offre, la mission se pose ici sur son jour, avec ses coordonnées." />)}
      <p className="s c">{aVenir} mission{aVenir > 1 ? "s" : ""} à venir au total{ecartees.length ? <> · <Link href="/app/pro/missions?vue=annulees" className="voir">Annulées et litiges ({ecartees.length})</Link></> : null}</p>
    </main>
    </>
  );
}
