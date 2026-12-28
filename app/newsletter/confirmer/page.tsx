import type { Metadata } from "next";
import Link from "next/link";
import { LogoCouleur } from "@/components/Logo";
import { verifierConfirmation } from "@/lib/desinscription";
import { Confirmation } from "./confirmation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Confirmer mon inscription — DealBus", robots: { index: false, follow: false } };

export default async function ConfirmerPage({ searchParams }: { searchParams: Promise<{ i?: string; k?: string }> }) {
  const { i, k } = await searchParams;
  const id = verifierConfirmation(i ?? null, k ?? null);
  return (
    <main className="min-h-screen bg-asphalte text-blanc flex flex-col">
      <header className="px-7 py-5"><Link href="/" aria-label="Accueil DealBus" className="inline-block"><LogoCouleur className="h-[30px]" /></Link></header>
      <section className="flex-1 flex items-center">
        <div className="max-w-xl mx-auto px-7 py-16 w-full"><Confirmation requete={id ? `i=${id}&k=${k}` : null} /></div>
      </section>
    </main>
  );
}
