import Link from "next/link";
import { chargerClients, depuis, STATUT_CLIENT } from "@/lib/admin-crm";
import { euros } from "@/lib/frais";
import { initiales } from "@/lib/pro";
import { Ic, Vide, pluriel } from "../../ui";
import { exigerAdmin } from "../garde";
import { Bascule, Chiffre } from "../commun";

export const metadata = { title: "Clients", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Comptes clients (maquette admin de l'appli) : actifs, simples inscrits, inactifs. Recherche par nom, e-mail ou téléphone.
const VUES = { actifs: ["en_cours", "client"], inscrits: ["prospect"], inactifs: ["inactif"] } as const;
const PASTILLE: Record<string, string> = { en_cours: "or", client: "vert", prospect: "bleu", inactif: "bleu" };

export default async function AppAdminClients({ searchParams }: { searchParams: Promise<{ vue?: string; q?: string }> }) {
  const { vue: v = "actifs", q = "" } = await searchParams;
  const vue = (v in VUES ? v : "actifs") as keyof typeof VUES;
  await exigerAdmin("/app/admin/clients");
  const tous = await chargerClients();
  const cherche = q.trim().toLowerCase();
  const trouves = cherche ? tous.filter((c) => [c.nom, c.email, c.telephone].some((x) => x?.toLowerCase().includes(cherche))) : tous;
  const dans = (k: keyof typeof VUES) => trouves.filter((c) => (VUES[k] as readonly string[]).includes(c.statut));
  const liste = cherche ? trouves : dans(vue);
  const avecDemande = tous.filter((c) => c.nbDemandes > 0).length;
  const convertis = tous.filter((c) => c.statut === "client").length;
  const lien = (k: string) => `/app/admin/clients?vue=${k}`;

  return (
    <>
      <div className="titre-page"><h1>Comptes</h1></div>
      <main className="corps">
        <Bascule choix={[["/app/admin/transporteurs", "Transporteurs"], ["/app/admin/clients", "Clients"]]} actif="/app/admin/clients" />
        <form action="/app/admin/clients" method="get" className="champ">
          <small>Rechercher un client</small>
          <input type="search" name="q" defaultValue={q} placeholder="Nom, e-mail ou téléphone" enterKeyHint="search" autoComplete="off" />
        </form>
        {cherche ? (
          <p className="s">{pluriel(liste.length, "résultat")} pour « {q.trim()} ». <Link href={lien(vue)} className="voir">Effacer</Link></p>
        ) : (
          <>
            <div className="groupe">
              <Chiffre a="Comptes clients" b={tous.length} />
              <Chiffre a="Demandes devenues missions" b={avecDemande ? `${Math.round((convertis / avecDemande) * 100)} %` : "0 %"} />
              <Chiffre a="Commissions générées" b={euros(tous.reduce((s, c) => s + c.commissions, 0))} />
            </div>
            <div className="onglets">
              <Link href={lien("actifs")} className={vue === "actifs" ? "on" : ""}>Actifs · {dans("actifs").length}</Link>
              <Link href={lien("inscrits")} className={vue === "inscrits" ? "on" : ""}>Inscrits · {dans("inscrits").length}</Link>
              <Link href={lien("inactifs")} className={vue === "inactifs" ? "on" : ""}>Inactifs · {dans("inactifs").length}</Link>
            </div>
          </>
        )}
        {liste.map((c) => (
          <Link key={c.id} href={`/app/admin/clients/${c.id}`} className="bloc">
            <div className="offre-t"><span className="av">{initiales(c.nom || c.email || "C")}</span><span className="g"><b>{c.nom || "Sans nom"}</b><span className="s coupe">{c.email ?? "E-mail inconnu"}</span></span><span className={`pu ${PASTILLE[c.statut]}`}>{STATUT_CLIENT[c.statut].label}</span></div>
            <div className="bas-t">
              <span className="s">{c.nbDemandes ? [pluriel(c.nbDemandes, "demande"), c.nbOffres ? pluriel(c.nbOffres, "offre") : "", c.nbMissions ? pluriel(c.nbMissions, "mission") : ""].filter(Boolean).join(" · ") : "Aucune demande"} · {depuis(c.derniereActivite)}</span>
              <Ic n="droite" className="ch2" />
            </div>
          </Link>
        ))}
        {!liste.length && <Vide titre="Aucun client" texte={cherche ? "Aucun compte ne correspond à cette recherche." : "Rien dans cette liste."} />}
      </main>
    </>
  );
}
