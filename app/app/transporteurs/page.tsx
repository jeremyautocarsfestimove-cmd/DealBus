import Link from "next/link";
import { FEATURES } from "@/lib/features";

// Questions des transporteurs, ouvertes depuis l'écran de bienvenue (« Vous êtes transporteur ? »).
// Les réponses suivent les CGU (articles 12 et 13) : toute évolution des CGU se reporte ici.
export const metadata = { title: "Transporteurs | DealBus", robots: { index: false, follow: false } };

const QUESTIONS: { q: string; r: string }[] = [
  { q: "Qui peut s'inscrire ?", r: "Les professionnels du transport de voyageurs avec une société française et un titre d'exercice valide : licence communautaire, carte VTC, autorisation taxi ou attestation LOTI." },
  { q: "Comment créer mon compte ?", r: "Sur l'écran d'accueil, touchez « Créer un compte » puis « Je suis transporteur ». L'inscription se fait en 3 étapes, avec votre SIRET, votre licence et votre assurance. Elle est gratuite." },
  { q: "Comment mon compte est-il validé ?", r: "Votre titre d'exercice et votre RC Pro sont vérifiés manuellement. Vous recevez un e-mail dès que l'accès aux demandes est ouvert." },
  { q: "Quelles demandes vais-je recevoir ?", r: "Celles qui partent de vos zones. Vous choisissez vos départements de prise en charge et vous répondez aux demandes qui vous intéressent, au tarif que vous fixez. Rien ne vous oblige à répondre." },
  { q: "Combien ça coûte ?", r: "Pas d'abonnement, pas de frais d'inscription. Une commission est due seulement quand un client retient votre offre : 9 % du prix TTC jusqu'à 2 000 €, 7 % de 2 001 à 5 000 €, 5 % au-delà. Exemple : 82,80 € pour une sortie à 920 € TTC." },
  { q: "Quand la commission est-elle facturée ?", r: "30 jours avant le départ, ou dès la réservation si le départ est plus proche. Vous recevez la facture par e-mail, payable à réception et au plus tard sous 15 jours." },
  { q: "Et si la mission est annulée ?", r: "Avant la date de facturation, aucune commission n'est due. Une fois la commission facturée, elle reste acquise, que l'annulation vienne du client ou de vous." },
  { q: "Comment le client me paie-t-il ?", r: "Directement, selon votre contrat. Aucun paiement du transport ne passe par DealBus. Dans chaque offre, vous indiquez l'acompte demandé à la réservation : aucun, 30 % ou 50 %." },
  { q: "Le client voit-il mes coordonnées ?", r: "Seulement quand il retient votre offre. Avant, les échanges passent par la messagerie de l'appli." },
  ...(FEATURES.retours ? [{ q: "Puis-je vendre mes retours à vide ?", r: "Oui. Vous publiez le trajet, la date et un prix fixe pour l'autocar entier. Les clients le réservent tel quel, avec la même commission que pour un transport classique." }] : []),
  ...(FEATURES.bourse ? [{ q: "Comment marche la bourse entre confrères ?", r: "Vous publiez gratuitement une mission que vous ne pouvez pas assurer, avec un prix hors taxes. Le confrère vérifié qui la reprend règle à DealBus la même commission que pour un transport classique. Pas d'abonnement." }] : []),
];

export default function AppTransporteurs() {
  return (
    <>
      <main className="corps faq">
        <h1 className="q">Transporteurs, vos questions.</h1>
        <p className="s">Recevez les demandes de groupes de votre secteur et répondez à votre prix.</p>
        {QUESTIONS.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.r}</p>
          </details>
        ))}
        <p className="s c">Une autre question ? Écrivez à <a href="mailto:contact@dealbus.fr">contact@dealbus.fr</a></p>
      </main>
      <div className="pied">
        <Link className="btn" href="/app/pro/inscription">Commencer l&apos;inscription</Link>
        <p className="lienbas">Déjà inscrit ? <Link href="/app/connexion?vue=connexion"><b>Se connecter</b></Link></p>
      </div>
    </>
  );
}
