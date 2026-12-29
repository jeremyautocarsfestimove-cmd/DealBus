// Texte des CGU, partagé entre la page du site et l'écran de l'appli.
function Article({ n, titre, children }: { n: number; titre: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="h-display text-xl mb-3">
        <span className="text-ambre mr-2.5">{n}.</span>{titre}
      </h2>
      <div className="text-[14.5px] leading-relaxed text-blanc-dim space-y-3">{children}</div>
    </section>
  );
}

export function ContenuCgu() {
  return (
    <>
        <p className="eyebrow mb-4">Cadre d&apos;utilisation</p>
        <h1 className="h-display text-4xl mb-3">Conditions Générales d&apos;Utilisation</h1>
        <p className="font-mono text-xs text-blanc-faint mb-12">
          Dernière mise à jour : 29 décembre 2026 · Version 1.4 (version 1.3 du 27 décembre 2026 : sans le prix proposé par le Client ; version 1.2 du 27 décembre 2026 : commission des Retours à vide réduite de deux points, bourse entre confrères non prévue ; version 1.1 du 7 novembre 2026 : commission facturée après le transport ; version 1.0 du 17 août 2026 : facturation mensuelle après réalisation)
        </p>

        <Article n={1} titre="Éditeur et hébergement">
          <p>
            La plateforme DealBus, accessible à l&apos;adresse dealbus.fr (ci-après « la Plateforme »),
            est éditée par DEALBUS, SASU au capital de 500 €,
            immatriculée sous le numéro SIREN 933210296, dont le siège social est situé 78270 Limetz-Villez.
          </p>
          <p>
            Directeur de la publication : Peloso Jeremy · Contact : contact@dealbus.fr.
            La Plateforme est hébergée par Vercel Inc. (440 N Barranca Ave #4133, Covina, CA 91723,
            États-Unis) ; les données sont hébergées par Supabase (infrastructure située dans
            l&apos;Union européenne).
          </p>
          <p>
            DealBus est un opérateur indépendant : la Plateforme n&apos;appartient à aucun
            transporteur, groupement de transporteurs ou opérateur logistique, et n&apos;est
            liée à aucun d&apos;eux par un accord d&apos;exclusivité.
          </p>
        </Article>

        <Article n={2} titre="Objet et acceptation">
          <p>
            Les présentes Conditions Générales d&apos;Utilisation (« CGU ») encadrent l&apos;accès
            à la Plateforme et l&apos;usage de ses services. Toute navigation sur la Plateforme,
            toute création de compte et toute utilisation des services emportent acceptation
            pleine et entière des présentes CGU.
          </p>
          <p>
            DealBus peut faire évoluer les CGU à tout moment ; la version applicable est celle
            en ligne au moment de l&apos;utilisation. Les Utilisateurs inscrits sont informés des
            modifications substantielles par email ou lors de leur connexion. L&apos;usage
            continu de la Plateforme après modification vaut acceptation de la nouvelle version.
          </p>
        </Article>

        <Article n={3} titre="Définitions">
          <p><strong className="text-blanc">Client</strong> : toute personne physique ou morale (particulier, association, entreprise, établissement, collectivité) ayant créé un compte pour publier des Demandes de transport de groupe.</p>
          <p><strong className="text-blanc">Transporteur</strong> : tout professionnel du transport de personnes (autocariste, exploitant VTC, taxi, transporteur LOTI/capacitaire) ayant créé un compte professionnel, dont l&apos;inscription a été validée par DealBus.</p>
          <p><strong className="text-blanc">Demande</strong> : annonce publiée par un Client décrivant un besoin de transport (trajet, dates et horaires, effectif, précisions) et le mode de consultation choisi.</p>
          <p><strong className="text-blanc">Offre</strong> : proposition tarifaire ferme émise par un Transporteur en réponse à une Demande en mode devis.</p>
          <p><strong className="text-blanc">Proposition de prix</strong> : prix proposé par un Client sur une Offre reçue, inférieur de dix pour cent (10 %) au plus au prix de cette Offre, dans les conditions de l&apos;article 7.</p>
          <p><strong className="text-blanc">Enchère</strong> : mode de consultation dans lequel les Transporteurs positionnent des prix successivement décroissants jusqu&apos;à une clôture fixée par le Client.</p>
          <p><strong className="text-blanc">Retour à vide</strong> : trajet publié par un Transporteur correspondant à un repositionnement de véhicule, proposé aux Clients à prix fixe pour la location du véhicule complet.</p>
          <p><strong className="text-blanc">Bourse entre confrères</strong> : espace réservé aux Transporteurs validés, invisible des Clients, dans lequel un Transporteur propose à ses confrères une mission qu&apos;il ne peut pas assurer lui-même, à un prix hors taxes qu&apos;il fixe.</p>
          <p><strong className="text-blanc">Sélection</strong> : acte par lequel le Client retient une Offre, valide le résultat d&apos;une Enchère, ou par lequel un Transporteur valide la réservation d&apos;un Retour à vide. La Sélection déclenche la révélation mutuelle des identités et coordonnées.</p>
          <p><strong className="text-blanc">Mission</strong> : prestation de transport issue d&apos;une Sélection, conclue directement entre le Client et le Transporteur.</p>
        </Article>

        <Article n={4} titre="Nature du service">
          <p>
            DealBus est une plateforme de mise en relation. Elle permet aux Clients de recevoir
            des propositions de Transporteurs vérifiés, de les comparer et d&apos;en retenir une ;
            elle permet aux Transporteurs d&apos;accéder à des Demandes qualifiées et de valoriser
            leurs trajets de repositionnement.
          </p>
          <p>
            DealBus n&apos;est ni transporteur, ni commissionnaire de transport, ni agence de
            voyages : la Plateforme n&apos;est pas partie au contrat de transport, lequel se forme
            directement et exclusivement entre le Client et le Transporteur au moment de la
            Sélection. Le prix de la prestation est réglé par le Client directement au
            Transporteur, selon les modalités convenues entre eux ; aucune somme n&apos;est
            encaissée par DealBus pour le compte de l&apos;un ou de l&apos;autre.
          </p>
        </Article>

        <Article n={5} titre="Comptes et validation des Transporteurs">
          <p>
            La création d&apos;un compte Client requiert un email valide et un mot de passe ;
            celle d&apos;un compte Transporteur requiert en outre l&apos;identité du responsable,
            la raison sociale, le numéro SIREN, le titre d&apos;exercice de la profession
            (licence communautaire ou de transport intérieur, autorisation de stationnement,
            inscription au registre des VTC, attestation LOTI selon le cas), le secteur
            d&apos;activité et les départements d&apos;intervention.
          </p>
          <p>
            Chaque compte Transporteur fait l&apos;objet d&apos;une validation manuelle par
            DealBus avant tout accès aux Demandes. DealBus peut solliciter toute pièce
            justificative (titre d&apos;exercice, attestation d&apos;assurance responsabilité
            civile professionnelle en cours de validité) et refuser, suspendre ou clôturer un
            compte dont les informations se révéleraient inexactes, incomplètes ou périmées.
          </p>
          <p>
            Les identifiants sont strictement personnels ; chaque Utilisateur est responsable
            de leur confidentialité et de l&apos;usage fait de son compte.
          </p>
        </Article>

        <Article n={6} titre="Demandes des Clients">
          <p>
            La publication d&apos;une Demande est gratuite et sans engagement pour le Client.
            Le Client s&apos;engage à décrire son besoin avec exactitude (trajet, horaires,
            effectif, contraintes particulières) : les propositions des Transporteurs sont
            établies sur la foi de ces informations.
          </p>
          <p>
            Un extrait anonymisé des Demandes en cours (villes, date, effectif, mode) peut être
            affiché publiquement sur la Plateforme, sans aucune donnée permettant
            d&apos;identifier le Client. Le détail des Demandes n&apos;est accessible qu&apos;aux
            Transporteurs validés intervenant dans la zone concernée, qui peuvent également en
            être informés par email.
          </p>
          <p>
            DealBus se réserve la faculté de retirer toute Demande manifestement incohérente,
            frauduleuse, sans rapport avec du transport de personnes ou contraire aux présentes CGU.
          </p>
        </Article>

        <Article n={7} titre="Mode devis : l'offre unique et le prix proposé par le Client">
          <p>
            En mode devis, chaque Transporteur ne peut émettre qu&apos;une seule Offre par
            Demande. Cette Offre est ferme et définitive : elle ne peut être ni modifiée ni
            surenchérie, et engage le Transporteur à réaliser la prestation au prix TTC indiqué,
            toutes sujétions comprises (péages, parkings, frais de conducteur), sauf mention
            contraire explicite portée dans l&apos;Offre ou dans les conditions du Transporteur.
          </p>
          <p>
            Le Client compare les Offres reçues sur la base des éléments anonymisés fournis
            (prix, véhicule proposé, note et volume d&apos;avis, ancienneté d&apos;activité sur
            la Plateforme, conditions) et retient librement celle de son choix, selon ses
            propres critères.
          </p>
          <p>
            Le Client peut aussi adresser au Transporteur une Proposition de prix sur son Offre.
            Le prix proposé ne peut être inférieur de plus de dix pour cent (10 %) au prix de
            l&apos;Offre. Le Client ne peut avoir qu&apos;une seule Proposition de prix en
            attente par Demande, et n&apos;en adresse qu&apos;une par Offre. Tant que le
            Transporteur n&apos;a pas répondu, le Client peut la retirer ; il ne peut pas retenir
            une autre Offre sans l&apos;avoir retirée.
          </p>
          <p>
            La Proposition de prix engage le Client : si elle est acceptée, la Sélection est
            réalisée au prix proposé, sans autre confirmation de sa part, et produit les mêmes
            effets qu&apos;une Offre retenue. Le Transporteur dispose de quarante-huit (48) heures
            pour l&apos;accepter ou la refuser. En cas de refus ou sans réponse dans ce délai,
            la Proposition de prix devient caduque et l&apos;Offre reste valable à son prix
            d&apos;origine.
          </p>
          <p>
            Le Transporteur peut régler dans son espace une baisse acceptée d&apos;office, de
            cinq pour cent (5 %) ou de dix pour cent (10 %). Toute Proposition de prix comprise
            dans cette limite est alors acceptée immédiatement en son nom, sans intervention de
            sa part, et la Sélection est réalisée. Ce réglage vaut acceptation anticipée ; il
            est modifiable à tout moment, pour les Propositions de prix à venir, et n&apos;est
            pas communiqué aux Clients.
          </p>
        </Article>

        <Article n={8} titre="Mode enchère">
          <p>
            En mode enchère, le Client fixe lors de la publication la date et l&apos;heure de
            clôture (au plus tard trois heures avant le départ). Les Transporteurs positionnent
            des prix successivement décroissants, chaque nouveau prix devant être inférieur
            d&apos;au moins un pour cent au meilleur prix en cours. L&apos;enchère court
            jusqu&apos;à son terme : aucune clôture anticipée n&apos;est possible, quel que soit
            le niveau de prix atteint.
          </p>
          <p>
            À la clôture, le Client dispose du choix de valider le meilleur prix — ce qui vaut
            Sélection du Transporteur correspondant — ou de ne pas donner suite, auquel cas la
            Demande est close sans qu&apos;aucune partie ne soit engagée. Chaque prix positionné
            par un Transporteur constitue un engagement ferme de réaliser la prestation à ce
            prix en cas de validation par le Client.
          </p>
        </Article>

        <Article n={9} titre="Retours à vide et bourse entre confrères">
          <p>
            Un Transporteur peut publier un Retour à vide : un trajet de repositionnement de son
            véhicule, proposé à prix fixe pour la location du véhicule complet par un seul
            groupe. Il ne s&apos;agit en aucun cas de vente de places individuelles ni d&apos;un
            service régulier de transport.
          </p>
          <p>
            La réservation d&apos;un Retour à vide par un Client est soumise à la validation
            expresse du Transporteur. Tant que celui-ci n&apos;a pas statué, le trajet
            n&apos;est proposé à aucun autre Client. En cas de refus, le Client peut renouveler
            sa demande tant que le trajet demeure disponible. La validation vaut Sélection.
          </p>
          <p>
            Un Transporteur validé peut publier dans la Bourse entre confrères une mission
            qu&apos;il ne peut pas assurer, avec son trajet, sa date, le nombre de places et un
            prix hors taxes. La publication est gratuite et son auteur reste anonyme tant que
            la mission n&apos;est pas reprise. Le premier Transporteur validé qui reprend la
            mission s&apos;engage à l&apos;exécuter aux conditions publiées ; les coordonnées
            des deux Transporteurs leur sont alors communiquées.
          </p>
          <p>
            La sous-traitance qui en résulte est conclue directement entre les deux
            Transporteurs, sous leur seule responsabilité, y compris à l&apos;égard du client
            final et au regard de la réglementation du transport de voyageurs. DealBus
            n&apos;y est pas partie et ne garantit ni l&apos;exécution de la mission ni son
            paiement entre confrères.
          </p>
        </Article>

        <Article n={10} titre="Anonymat et révélation des identités">
          <p>
            Jusqu&apos;à la Sélection, Clients et Transporteurs demeurent mutuellement anonymes :
            les Transporteurs apparaissent sous un numéro accompagné de leurs indicateurs de
            réputation ; l&apos;identité et les coordonnées du Client ne sont pas communiquées.
          </p>
          <p>
            Il est en conséquence interdit, avant Sélection, de communiquer ou de solliciter par
            quelque moyen que ce soit (contenu d&apos;une Offre, conditions, précisions de
            Demande, pièce jointe) des éléments d&apos;identification directe ou indirecte :
            nom ou raison sociale, téléphone, email, adresse de site internet, réseaux sociaux,
            ou toute formulation destinée à permettre une prise de contact hors Plateforme.
          </p>
          <p>
            La Sélection déclenche la communication réciproque des identités et coordonnées
            (nom, téléphone, email) aux seules deux parties concernées, afin de leur permettre
            de finaliser et d&apos;exécuter le contrat de transport.
          </p>
        </Article>

        <Article n={11} titre="Messagerie">
          <p>
            DealBus met à la disposition des Clients et des Transporteurs un espace d&apos;échange
            de messages rattaché à chaque Demande. Chaque message est également transmis par
            email à son destinataire. La messagerie sert uniquement à échanger sur la Demande
            concernée : questions sur le trajet, les horaires, le groupe, les équipements ou
            les conditions d&apos;une Offre.
          </p>
          <p>Les Utilisateurs, et en particulier les Transporteurs, s&apos;engagent à :</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>répondre dans un délai raisonnable aux messages reçus ;</li>
            <li>communiquer tout prix exclusivement par la publication d&apos;une Offre, jamais dans un message ;</li>
            <li>ne pas indiquer, avant la Sélection, d&apos;adresse email, de numéro de téléphone, de raison sociale, de nom d&apos;établissement, d&apos;adresse de site internet ou de réseau social, ni solliciter ces éléments auprès de l&apos;autre partie ;</li>
            <li>ne pas utiliser la messagerie pour promouvoir ses propres services ou ceux d&apos;un tiers, ni pour inciter l&apos;autre partie à poursuivre l&apos;échange hors de la Plateforme ;</li>
            <li>ne pas tenter de contourner la Plateforme par quelque moyen que ce soit ;</li>
            <li>s&apos;exprimer correctement et avec courtoisie, sans propos dénigrants, injurieux ou portant atteinte aux droits d&apos;un tiers.</li>
          </ul>
          <p>
            La Plateforme applique des contrôles automatiques : un message contenant des
            coordonnées avant la Sélection, ou un prix hors Offre, est refusé à l&apos;envoi.
            Toute infraction constatée peut donner lieu à un avertissement, à la suspension
            temporaire du compte ou à sa suppression définitive sans préavis, et au refus
            d&apos;accès à tout ou partie du Service.
          </p>
          <p>
            Les messages sont publiés sous la seule responsabilité de leurs auteurs. DealBus
            peut consulter les échanges en cas de litige ou de signalement et se réserve le droit
            de supprimer tout message manifestement incohérent, injurieux, illicite ou contraire
            aux bonnes mœurs. Après la Sélection, les deux parties concernées peuvent librement
            échanger leurs coordonnées et poursuivre leurs échanges par tout moyen.
          </p>
        </Article>

        <Article n={12} titre="Commission et facturation">
          <p>
            L&apos;usage de la Plateforme est intégralement gratuit pour les Clients, qui ne
            règlent aucune somme à DealBus. Les Transporteurs sont redevables d&apos;une
            commission uniquement lorsqu&apos;une Sélection a lieu. Aucun abonnement, aucun frais
            d&apos;inscription, aucun coût d&apos;accès aux Demandes ne sont facturés.
          </p>
          <p>
            La commission est calculée sur le prix TTC de la Mission selon le barème dégressif
            suivant : neuf pour cent (9 %) jusqu&apos;à 2 000 € ; sept pour cent (7 %) de
            2 001 € à 5 000 € ; cinq pour cent (5 %) au-delà de 5 000 €. Ce taux est réduit
            d&apos;un point pour les Missions issues du mode enchère, sans pouvoir être
            inférieur à trois pour cent (3 %). Les Missions issues d&apos;un Retour à vide
            sont soumises au barème ci-dessus, sans réduction. Le taux applicable et le montant de la commission sont affichés au
            Transporteur avant tout engagement. Lorsque la Sélection est réalisée au prix d&apos;une
            Proposition de prix (article 7), la commission est calculée sur ce prix, au taux
            affiché au Transporteur lors de l&apos;envoi de son Offre. Le montant de la commission s&apos;entend toutes
            taxes comprises, la TVA au taux de 20 % étant récupérable par le Transporteur
            assujetti.
          </p>
          <p>
            Pour une mission reprise dans la Bourse entre confrères, la commission est due par
            le seul Transporteur qui reprend la mission. Elle est calculée selon le même barème
            sur le prix toutes taxes comprises, c&apos;est-à-dire le prix hors taxes publié
            augmenté de la TVA applicable au transport de voyageurs (10 %). Son montant est
            affiché avant la reprise. La reprise vaut acceptation expresse de cette commission
            et tient lieu de Sélection pour l&apos;application du présent article.
          </p>
          <p>
            La commission est facturée trente (30) jours avant la date de départ. Lorsque la
            Sélection intervient moins de trente jours avant le départ, elle est facturée dès
            la Sélection. La facture est émise et adressée au Transporteur sous forme
            électronique ; elle est payable à réception et au plus tard quinze (15) jours après
            son émission.
          </p>
          <p>
            Tant que la date de facturation n&apos;est pas atteinte, l&apos;annulation de la
            Mission ne donne lieu à aucune commission. À compter de cette date, la commission
            est définitivement acquise à DealBus : elle reste due en totalité, que le transport
            soit ensuite réalisé ou non, et quelle que soit la partie à l&apos;origine de
            l&apos;annulation. Elle ne donne lieu à aucun remboursement ni avoir.
          </p>
          <p>
            L&apos;envoi d&apos;une Offre vaut acceptation expresse, par le Transporteur, de la
            commission qui en résulterait et de sa facturation aux conditions du présent
            article ; cette acceptation est enregistrée avec l&apos;Offre. Le défaut de paiement
            des commissions dues entraîne, après relance restée sans effet, la suspension de
            l&apos;accès aux Demandes puis la clôture du compte, sans préjudice du recouvrement
            des sommes dues.
          </p>
          <p>
            Les Offres envoyées avant l&apos;entrée en vigueur de la présente version restent
            soumises aux conditions de commission de la version qu&apos;elles mentionnent
            (version 1.1 : facturation le lendemain de la fin du transport).
          </p>
        </Article>

        <Article n={13} titre="Acompte, annulations et vérifications">
          <p>
            Le Transporteur indique dans chaque Offre l&apos;acompte qu&apos;il demande au Client à la
            réservation : aucun acompte, trente pour cent (30 %) ou cinquante pour cent (50 %)
            du prix. Ce montant est affiché au Client sur l&apos;Offre et avant la Sélection.
            L&apos;acompte et le solde sont réglés directement au Transporteur, selon son contrat ;
            DealBus n&apos;encaisse aucune somme pour le compte de l&apos;un ou de l&apos;autre.
          </p>
          <p>
            Lorsque le Client annule la Mission, la part du prix du transport qu&apos;il doit au
            Transporteur est la suivante, sauf conditions plus favorables au Client prévues par
            le Transporteur : rien plus de trente (30) jours avant le départ ; trente pour cent
            (30 %) de trente à quinze jours ; cinquante pour cent (50 %) de quatorze à huit
            jours ; cent pour cent (100 %) à moins de huit jours. Lorsque l&apos;annulation
            intervient plus de trente jours avant le départ, le Transporteur restitue au Client
            l&apos;acompte versé, au plus tard quatorze (14) jours après l&apos;annulation. Ces sommes se
            règlent entre le Client et le Transporteur ; DealBus n&apos;intervient pas dans leur
            recouvrement.
          </p>
          <p>
            Lorsque le Transporteur annule la Mission, il restitue au Client l&apos;intégralité des
            sommes versées. DealBus peut alors relancer la Demande auprès des autres
            Transporteurs. La commission déjà facturée reste acquise à DealBus dans les
            conditions de l&apos;article 12.
          </p>
          <p>
            Toute annulation d&apos;une Mission, qu&apos;elle émane du Client ou du
            Transporteur, prend la forme d&apos;une demande d&apos;annulation motivée,
            déposée sans délai sur la Plateforme. L&apos;autre partie en est informée.
            L&apos;annulation ne devient effective qu&apos;après validation par DealBus ;
            jusque-là, la Mission reste prévue aux conditions convenues. DealBus peut refuser
            une annulation dont le motif est manifestement insuffisant ou contraire aux
            présentes conditions. Il en va de même d&apos;une Demande ayant déjà reçu des
            Offres. Les demandes d&apos;annulation et les décisions sont enregistrées et
            horodatées. La date retenue pour l&apos;application du présent article et de
            l&apos;article 12 est celle du dépôt de la demande d&apos;annulation.
          </p>
          <p>
            Afin de garantir la sincérité des déclarations, DealBus peut interroger le Client
            après la date prévue du trajet pour confirmer la réalité de l&apos;annulation. En
            cas de déclarations divergentes ou d&apos;indices sérieux de contournement, la
            Mission est placée en litige et instruite par DealBus ; les deux parties
            s&apos;engagent à coopérer de bonne foi à cette instruction. Un taux
            d&apos;annulation anormalement élevé peut entraîner une revue du compte du
            Transporteur.
          </p>
        </Article>

        <Article n={14} titre="Loyauté de la mise en relation — droit de suite">
          <p>
            La valeur du service rendu par DealBus réside dans la mise en relation. En
            conséquence, toute prestation de transport conclue entre un Client et un
            Transporteur mis en relation par la Plateforme, portant sur la Demande ayant donné
            lieu à cette mise en relation ou en découlant directement, donne lieu à commission
            dans les conditions de l&apos;article 12 — y compris lorsqu&apos;elle est
            conclue, modifiée ou réglée en dehors de la Plateforme, et ce pendant une durée de
            douze (12) mois suivant la révélation des identités.
          </p>
          <p>
            Constitue notamment un contournement : la conclusion en direct d&apos;une prestation
            correspondant à une Demande publiée sur la Plateforme ; l&apos;annulation de
            complaisance d&apos;une Mission suivie de sa réalisation effective ; la minoration
            du prix déclaré. Tout contournement avéré rend la commission éludée immédiatement
            exigible, majorée des frais de recouvrement, et expose son auteur à la clôture
            définitive de son compte.
          </p>
          <p>
            Demeure en revanche libre de toute commission la relation commerciale nouvelle et
            distincte que les parties développeraient au-delà de la période précitée, pour des
            besoins sans lien avec la Demande d&apos;origine.
          </p>
        </Article>

        <Article n={15} titre="Obligations des Transporteurs">
          <p>Le Transporteur s&apos;engage, pendant toute la durée de son inscription, à :</p>
          <p>
            — détenir et maintenir en cours de validité l&apos;ensemble des titres, licences,
            autorisations et inscriptions requis pour l&apos;exercice de son activité, ainsi
            qu&apos;une assurance de responsabilité civile professionnelle couvrant le transport
            de personnes ;<br />
            — respecter la réglementation sociale et de sécurité applicable au transport de
            personnes, notamment les temps de conduite et de repos ;<br />
            — affecter aux Missions des conducteurs qualifiés et des véhicules conformes,
            entretenus et contrôlés ;<br />
            — honorer chaque Offre, prix d&apos;enchère et Retour à vide publiés, au prix et aux
            conditions annoncés ;<br />
            — ne pas sous-traiter une Mission sans l&apos;accord exprès du Client ;<br />
            — régler les commissions dues à réception de facture ;<br />
            — indiquer dans chaque Offre l&apos;acompte demandé au Client et restituer les sommes
            dues en cas d&apos;annulation, dans les conditions de l&apos;article 13.
          </p>
        </Article>

        <Article n={16} titre="Avis et réputation">
          <p>
            À l&apos;issue d&apos;une Mission déclarée réalisée, le Client peut publier une
            évaluation du Transporteur (note de 1 à 5 et commentaire facultatif). Les
            évaluations, agrégées en une note moyenne, participent au profil public anonymisé
            du Transporteur.
          </p>
          <p>
            Les avis expriment l&apos;opinion de leurs auteurs, qui s&apos;engagent à la
            sincérité et à la mesure de leurs propos. Toute manipulation du système
            d&apos;évaluation (avis de complaisance, dénigrement organisé, sollicitation
            d&apos;avis contre avantage) est interdite. DealBus peut retirer un avis
            manifestement injurieux, mensonger ou étranger à la prestation, à la demande
            motivée d&apos;une partie ou de sa propre initiative ; le retrait entraîne le
            recalcul de la note. Des évaluations durablement insuffisantes, ou tout avis
            mettant en cause la sécurité des passagers, peuvent justifier la suspension ou la
            clôture du compte du Transporteur.
          </p>
        </Article>

        <Article n={17} titre="Suspension et clôture des comptes">
          <p>
            DealBus peut adresser un avertissement, suspendre temporairement ou clôturer
            définitivement un compte, sans indemnité, en cas de manquement aux présentes CGU,
            et notamment : informations d&apos;inscription inexactes ou périmées, tentative de
            contournement, non-paiement des commissions, comportement déloyal ou dangereux,
            usage frauduleux de la Plateforme. Sauf urgence ou fraude caractérisée, la mesure
            est précédée d&apos;une information permettant à l&apos;Utilisateur de présenter
            ses observations.
          </p>
          <p>
            Tout Utilisateur peut par ailleurs demander à tout moment la clôture de son compte
            en écrivant à contact@dealbus.fr ; les commissions afférentes aux Missions déjà
            sélectionnées restent dues.
          </p>
        </Article>

        <Article n={18} titre="Données personnelles">
          <p>
            DealBus traite les données personnelles des Utilisateurs en qualité de responsable
            de traitement, aux fins de fourniture du service (gestion des comptes, mise en
            relation, notifications, facturation des commissions, prévention de la fraude) et
            sur les bases légales de l&apos;exécution du contrat et de l&apos;intérêt légitime.
            Les données ne sont ni vendues ni transmises à des tiers à des fins commerciales ;
            elles ne sont communiquées à l&apos;autre partie d&apos;une Mission qu&apos;au
            moment de la Sélection, dans la mesure nécessaire à l&apos;exécution du contrat de
            transport.
          </p>
          <p>
            Conformément au Règlement (UE) 2016/679 (RGPD) et à la loi Informatique et
            Libertés, chaque Utilisateur dispose de droits d&apos;accès, de rectification,
            d&apos;effacement, de limitation, d&apos;opposition et de portabilité, exerçables
            à l&apos;adresse contact@dealbus.fr. Il peut introduire une réclamation auprès de
            la CNIL. Les données sont conservées pendant la durée de la relation puis archivées
            selon les durées légales applicables (notamment comptables).
          </p>
        </Article>

        <Article n={19} titre="Propriété intellectuelle">
          <p>
            La Plateforme, sa marque, son identité visuelle, ses textes, son code, ses bases de
            données et l&apos;ensemble de leurs éléments constitutifs sont la propriété
            exclusive de l&apos;éditeur. Toute reproduction, extraction ou réutilisation, en
            tout ou partie, sans autorisation écrite préalable est interdite. Les contenus
            publiés par les Utilisateurs (Demandes, Offres, conditions, avis) restent leur
            propriété ; ils concèdent à DealBus une licence non exclusive de les héberger,
            afficher et adapter techniquement pour les besoins du service.
          </p>
        </Article>

        <Article n={20} titre="Responsabilité de DealBus">
          <p>
            DealBus est tenue d&apos;une obligation de moyens quant à la disponibilité et au
            bon fonctionnement de la Plateforme, et ne saurait répondre des interruptions dues
            à la maintenance, aux réseaux ou à des causes extérieures. DealBus ne garantit ni
            aux Clients d&apos;obtenir des propositions, ni aux Transporteurs d&apos;être
            sélectionnés.
          </p>
          <p>
            N&apos;étant pas partie au contrat de transport, DealBus n&apos;encourt aucune
            responsabilité au titre de la formation, de l&apos;exécution, de
            l&apos;inexécution ou du paiement de la prestation de transport, qui relèvent
            exclusivement du Client et du Transporteur. En toute hypothèse, et dans la limite
            permise par la loi, la responsabilité de DealBus est exclue pour les préjudices
            indirects et plafonnée, tous préjudices confondus, aux sommes effectivement
            perçues de l&apos;Utilisateur concerné au cours des six mois précédant le fait
            générateur.
          </p>
        </Article>

        <Article n={21} titre="Droit applicable et litiges">
          <p>
            Les présentes CGU sont soumises au droit français. En cas de différend, les parties
            rechercheront prioritairement une solution amiable. Le Client consommateur peut
            recourir gratuitement au médiateur de la consommation dont relève DealBus
            ou à la plateforme européenne de règlement en ligne des
            litiges. À défaut de résolution amiable, compétence est attribuée aux tribunaux
            français ; pour les Utilisateurs professionnels, compétence exclusive est attribuée
            au tribunal des activités économiques du ressort du siège de l&apos;éditeur.
          </p>
        </Article>

        <p className="font-mono text-[11px] text-blanc-faint border-t border-ligne pt-6 mt-12">
          Document établi le 17 août 2026. Pour toute question relative aux présentes :
          contact@dealbus.fr.
        </p>
    </>
  );
}
