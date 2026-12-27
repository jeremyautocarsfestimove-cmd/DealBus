# Fiches DealBus pour l'App Store et Google Play

État au 27/12/2026 : textes, sous-titre, catégorie, adresses et build 5 saisis dans App Store Connect. Restent les captures, la classification par âge, la fiche de confidentialité, le prix et les comptes de démonstration.

Textes prêts à coller. Les limites de longueur sont celles des stores.

## Communs

- **Nom** : DealBus
- **Catégorie** : Voyages (Apple), Voyages et infos locales (Google)
- **Classification** : tout public
- **Site** : https://dealbus.fr
- **Assistance** : https://dealbus.fr/aide
- **Confidentialité** : https://dealbus.fr/confidentialite
- **Copyright** : 2026 DEALBUS

## App Store

**Sous-titre (30 caractères maximum)**

    Autocar pour groupes sur devis

**Texte promotionnel (170 maximum)**

    Décrivez votre trajet, recevez les offres de transporteurs vérifiés et réservez celle qui vous convient. Profitez aussi des autocars qui rentrent à vide, à prix réduit.

**Mots-clés (100 maximum, séparés par des virgules)**

    autocar,bus,car,location,groupe,devis,chauffeur,sortie,voyage,transport,mariage,association,navette

**Description**

    DealBus met en relation les groupes qui cherchent un autocar avec chauffeur et les transporteurs de leur région.

    POUR LES GROUPES
    Association, club, entreprise, école ou famille : décrivez votre trajet en une minute. Les transporteurs vérifiés vous envoient leur prix. Vous comparez les offres et vous réservez celle qui vous convient.

    • Une seule demande, plusieurs offres à comparer
    • Transporteurs vérifiés : licence de transport et assurance contrôlées
    • Votre identité reste masquée jusqu'à votre choix
    • Notification dès qu'une offre arrive
    • Suivi de la demande jusqu'au jour du voyage
    • Gratuit pour les groupes

    AUTOCARS À PRIX RÉDUIT
    Un autocar qui rentre à vide peut vous emmener. Vous le réservez en entier, à prix fixe. Créez une alerte sur votre trajet : vous êtes prévenu dès qu'un autocar correspond.

    POUR LES TRANSPORTEURS
    Recevez les demandes de vos zones et répondez avec votre prix depuis votre téléphone. Suivez vos missions sur un planning mensuel. Publiez vos retours à vide. Confiez une mission à un confrère ou reprenez la sienne.

    Pas d'abonnement ni de frais d'inscription : une commission est due seulement quand un client vous choisit.

    DealBus est une plateforme de mise en relation. Le transport est réalisé et facturé par le transporteur que vous choisissez.

**Notes pour la vérification (visible d'Apple seulement)**

    DealBus is a French marketplace for coach hire with driver. Groups (associations, schools, companies, families) post a trip request; verified coach operators reply with a price; the group picks one offer. Operators can also publish empty return trips and pass jobs to each other.

    TEST ACCOUNTS
    Two accounts are provided: a customer account (in the sign-in fields above) and a coach operator account (below). Operator accounts are normally validated manually by DealBus after checking the transport licence, so the demo operator is already validated.
    Operator account: [e-mail] / [password]
    Please do not delete the demo accounts. To test account deletion, create a new account from the first screen and delete it in Mon compte > Supprimer mon compte.

    NATIVE FEATURES
    - Push notifications (new offer, offer selected, booking request, support message), with an in-app notification list (bell icon, top right).
    - Face ID or Touch ID sign-in: tick "Se connecter avec Face ID" on the sign-in screen. Credentials are stored in the iOS Keychain, protected by biometrics.
    - Native tab bar, full-screen layout, opening animation.
    - Monthly planning of confirmed jobs for operators.

    PAYMENTS
    There is no payment in the app and no digital content. The service is free for customers. The transport is a real-world service, paid by the customer directly to the coach operator, outside the app. DealBus charges operators a commission, invoiced by bank transfer outside the app (guideline 3.1.3(e), goods and services consumed outside the app).

    The app is in French and is intended for users in France.

## Google Play

**Description courte (80 maximum)**

    Autocar avec chauffeur pour votre groupe : comparez les offres et réservez.

**Description complète** : reprendre la description de l'App Store.

**Visuels** : `stores/android/icone-512.png`, `stores/android/visuel-1024x500.png`, cinq captures en 1080 × 1920.

## Captures d'écran (dans cet ordre)

1. Accueil : « Où part votre groupe ? »
2. Offres reçues à comparer
3. Autocars à prix réduit
4. Demande de devis
5. Espace transporteur

Les fichiers de `stores/ios/` (1320 × 2868, iPhone 6,9 pouces) et `stores/android/` viennent des maquettes, avec des noms et des prix d'exemple.
Les stores demandent des captures de l'appli réelle : à refaire une fois l'appli en ligne.

## Données collectées (formulaires « Confidentialité » d'Apple et « Sécurité des données » de Google)

À confirmer avec la politique de confidentialité avant de remplir.

| Donnée | Pourquoi | Liée à la personne |
| --- | --- | --- |
| Nom, e-mail, téléphone | Compte, mise en relation avec le transporteur | Oui |
| Adresses de départ et d'arrivée du trajet | Demande de devis | Oui |
| Messages échangés | Messagerie client et transporteur | Oui |
| Identifiant de l'appareil | Envoi des notifications (Firebase) | Oui |
| Documents du transporteur | Vérification de l'entreprise | Oui |

- Pas de publicité, pas de revente de données, pas de suivi entre applications.
- Suppression du compte et des données possible depuis l'appli.
