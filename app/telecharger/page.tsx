import { Nav } from "@/components/Nav";
import { Telecharger } from "@/components/Telecharger";

export const metadata = { title: "Téléchargez l'appli DealBus", robots: { index: false, follow: false } };

// Page servie à la place des pages réservées à l'appli (voir lib/vitrine.ts et middleware.ts).
export default async function PageTelecharger({ searchParams }: { searchParams: Promise<{ depuis?: string }> }) {
  const { depuis } = await searchParams;
  return (<><Nav /><Telecharger pro={depuis === "pro"} /></>);
}
