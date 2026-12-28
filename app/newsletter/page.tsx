import type { Metadata } from "next";
import Link from "next/link";
import { LogoCouleur } from "@/components/Logo";
import { NewsletterForm } from "@/components/NewsletterForm";

export const metadata: Metadata = {
  title: "Newsletter : une idée de sortie en car par mois — DealBus",
  description: "Une idée de sortie de groupe en autocar par mois, avec des prix relevés sur de vrais devis. Gratuit, désinscription en un clic.",
  alternates: { canonical: "https://dealbus.fr/newsletter" },
};

export default function NewsletterPage() {
  return (
    <main className="min-h-screen bg-asphalte text-blanc flex flex-col">
      <header className="px-7 py-5"><Link href="/" aria-label="Accueil DealBus" className="inline-block"><LogoCouleur className="h-[30px]" /></Link></header>
      <section className="flex-1 flex items-center">
        <div className="max-w-xl mx-auto px-7 py-16 w-full">
          <h1 className="h-display text-[clamp(2rem,5vw,3rem)] leading-[1.05] mb-5">Une idée de sortie en car par mois.</h1>
          <p className="text-blanc-dim leading-relaxed mb-7">
            Une destination pour votre groupe et des prix relevés sur de vrais devis, pour savoir à quoi vous attendre avant de demander le vôtre.
          </p>
          <NewsletterForm />
        </div>
      </section>
    </main>
  );
}
