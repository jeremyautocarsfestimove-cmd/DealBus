import Link from "next/link";
import { redirect } from "next/navigation";
import { Nav } from "@/components/Nav";
import { finaliserPaiementFrais } from "@/lib/paiement";

export const metadata = { title: "Paiement des frais de service", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Retour du client après le paiement Stripe des frais de service.
export default async function RetourPaiementPage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  let suite: Awaited<ReturnType<typeof finaliserPaiementFrais>> = { etat: "inconnu" };
  if (session_id) {
    try { suite = await finaliserPaiementFrais(session_id); } catch { suite = { etat: "en_attente" }; }
  }

  if (suite.etat === "confirme") {
    redirect(suite.cible === "offre" && suite.demandeId ? `/mes-demandes/${suite.demandeId}?paiement=ok` : "/retours?paiement=ok");
  }

  return (
    <>
      <Nav />
      <main className="max-w-xl mx-auto px-7 py-20 text-center">
        {suite.etat === "en_attente" && (
          <>
            <h1 className="h-display text-3xl mb-4">Paiement en cours de confirmation.</h1>
            <p className="text-blanc-dim mb-8">Votre banque n&apos;a pas encore confirmé le paiement. Votre réservation s&apos;enregistre dès la confirmation, et vous recevez un e-mail. Vous pouvez recharger cette page dans une minute.</p>
          </>
        )}
        {suite.etat === "a_traiter" && (
          <>
            <h1 className="h-display text-3xl mb-4">Paiement reçu, réservation à régulariser.</h1>
            <p className="text-blanc-dim mb-8">Vos frais de service sont bien payés, mais la réservation n&apos;a pas pu être enregistrée automatiquement. Notre équipe s&apos;en occupe et vous écrit. Vous pouvez aussi nous joindre à contact@dealbus.fr.</p>
          </>
        )}
        {suite.etat === "inconnu" && (
          <>
            <h1 className="h-display text-3xl mb-4">Paiement introuvable.</h1>
            <p className="text-blanc-dim mb-8">Nous ne retrouvons pas ce paiement. Si vous venez de payer, écrivez-nous à contact@dealbus.fr.</p>
          </>
        )}
        <Link href="/mes-demandes" className="btn-primary">Voir mes demandes</Link>
      </main>
    </>
  );
}
