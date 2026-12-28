import { Nav } from "@/components/Nav";

export const metadata = {
  title: "Politique de confidentialité",
  description: "Quelles données DealBus collecte sur le site et dans l'application, pourquoi, et comment exercer vos droits.",
  alternates: { canonical: "/confidentialite" },
};

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="h-display text-xl mb-3">{titre}</h2>
      <div className="text-[14.5px] leading-relaxed text-blanc-dim space-y-3">{children}</div>
    </section>
  );
}

// Politique de confidentialité du site et de l'application DealBus (lien exigé par l'App Store et Google Play).
export default function ConfidentialitePage() {
  return (
    <>
      <Nav />
      <main className="max-w-3xl mx-auto px-7 py-14">
        <p className="eyebrow mb-4">Vos données</p>
        <h1 className="h-display text-4xl mb-3">Politique de confidentialité</h1>
        <p className="font-mono text-xs text-blanc-faint mb-12">Dernière mise à jour : 28 décembre 2026. Elle s&apos;applique au site dealbus.fr et à l&apos;application DealBus.</p>

        <Bloc titre="Qui est responsable de vos données">
          <p>DEALBUS, SASU, éditeur du site dealbus.fr et de l&apos;application DealBus, est responsable du traitement de vos données. Pour toute question : contact@dealbus.fr.</p>
        </Bloc>

        <Bloc titre="Les données que nous collectons">
          <p><strong className="text-blanc">Votre compte</strong> : nom, adresse e-mail, numéro de téléphone, mot de passe (conservé sous forme chiffrée, que nous ne pouvons pas lire).</p>
          <p><strong className="text-blanc">Vos demandes de transport</strong> : adresses de départ et d&apos;arrivée, dates, nombre de passagers, type de groupe, précisions que vous ajoutez.</p>
          <p><strong className="text-blanc">Si vous êtes transporteur</strong> : raison sociale, SIREN, adresse du dépôt, zones desservies, véhicules, documents de vérification de l&apos;entreprise, offres envoyées, missions et factures de commission.</p>
          <p><strong className="text-blanc">Vos échanges</strong> : messages envoyés par la messagerie entre client et transporteur, messages au support, avis déposés après un transport.</p>
          <p><strong className="text-blanc">Dans l&apos;application</strong> : un identifiant technique de l&apos;appareil, qui sert uniquement à vous envoyer les notifications si vous les autorisez.</p>
          <p><strong className="text-blanc">Si vous vous inscrivez à la newsletter</strong> : votre adresse e-mail et la date de votre confirmation.</p>
          <p>Nous ne collectons pas votre position, vos contacts ni vos photos. Aucun paiement n&apos;est effectué dans l&apos;application : nous ne traitons aucune donnée de carte bancaire.</p>
        </Bloc>

        <Bloc titre="Face ID et Touch ID">
          <p>Si vous activez la connexion par Face ID ou Touch ID, vos identifiants sont enregistrés dans le trousseau sécurisé de votre téléphone. Ils ne quittent pas l&apos;appareil. DealBus n&apos;a jamais accès à vos données biométriques, qui restent gérées par le téléphone.</p>
        </Bloc>

        <Bloc titre="Pourquoi nous les utilisons">
          <p>Vos données servent à faire fonctionner le service : créer votre compte, transmettre votre demande aux transporteurs de la zone, vous envoyer leurs offres, mettre en relation le client et le transporteur retenu, vous prévenir par e-mail ou par notification, facturer les commissions aux transporteurs, prévenir la fraude et répondre à vos questions.</p>
          <p>Ces traitements reposent sur l&apos;exécution du contrat qui vous lie à DealBus, sur nos obligations légales (comptabilité) et sur notre intérêt légitime à sécuriser la plateforme. Les notifications reposent sur votre accord, que vous pouvez retirer à tout moment dans les réglages du téléphone.</p>
          <p>La newsletter est envoyée aux personnes qui s&apos;y sont inscrites et aux titulaires d&apos;un compte. Chaque numéro contient un lien pour ne plus la recevoir.</p>
          <p>Nous ne faisons pas de publicité ciblée, nous ne vendons pas vos données et nous ne vous suivons pas d&apos;une application ou d&apos;un site à l&apos;autre.</p>
        </Bloc>

        <Bloc titre="Avec qui elles sont partagées">
          <p>Votre identité et vos coordonnées restent masquées tant qu&apos;aucune offre n&apos;est retenue. Elles sont communiquées à l&apos;autre partie au moment où le client choisit un transporteur, dans la mesure nécessaire au transport.</p>
          <p>Nous faisons appel à des prestataires techniques, qui n&apos;utilisent vos données que pour notre compte : Supabase (base de données et authentification), Vercel (hébergement du site), Resend (envoi des e-mails), Google Firebase (envoi des notifications de l&apos;application) et Qonto (émission des factures de commission des transporteurs). Les adresses saisies sont complétées à l&apos;aide de services de recherche d&apos;adresses.</p>
          <p>Certains de ces prestataires peuvent traiter des données hors de l&apos;Union européenne. Ces transferts sont encadrés par les garanties prévues par le RGPD.</p>
        </Bloc>

        <Bloc titre="Combien de temps elles sont conservées">
          <p>Vos données sont conservées tant que votre compte existe. Après sa suppression, elles sont effacées ou rendues anonymes, à l&apos;exception des pièces que la loi nous impose de garder, notamment les factures, conservées dix ans.</p>
          <p>Si vous vous désinscrivez de la newsletter, votre adresse est gardée dans la seule liste des désinscrits, pour ne plus vous écrire. Vous pouvez en demander l&apos;effacement.</p>
        </Bloc>

        <Bloc titre="Vos droits">
          <p>Vous pouvez accéder à vos données, les faire rectifier ou effacer, en limiter le traitement, vous y opposer et en demander la portabilité. Écrivez à contact@dealbus.fr.</p>
          <p>Vous pouvez supprimer votre compte vous-même, à tout moment : dans l&apos;application, rubrique Mon compte, puis Supprimer mon compte.</p>
          <p>Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL (cnil.fr).</p>
        </Bloc>

        <p className="font-mono text-[11px] text-blanc-faint border-t border-ligne pt-6 mt-12">DEALBUS, contact@dealbus.fr.</p>
      </main>
    </>
  );
}
