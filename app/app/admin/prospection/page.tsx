import { exigerAdmin } from "../garde";
import { Bascule } from "../commun";
import { Prospection } from "./ecran";

export const metadata = { title: "Prospection", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Prospection par e-mail : transporteurs à recruter et organisateurs de voyages à faire venir, sur un seul écran.
export default async function AppAdminProspection({ searchParams }: { searchParams: Promise<{ liste?: string }> }) {
  const { liste: l } = await searchParams;
  const liste = l === "clients" ? "clients" : "transporteurs";
  await exigerAdmin("/app/admin/prospection");
  return (
    <main className="corps">
      <Bascule choix={[["/app/admin/prospection", "Transporteurs"], ["/app/admin/prospection?liste=clients", "Clients"]]} actif={liste === "clients" ? "/app/admin/prospection?liste=clients" : "/app/admin/prospection"} />
      <Prospection key={liste} liste={liste} />
    </main>
  );
}
