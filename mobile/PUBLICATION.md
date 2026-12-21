# Publier l'appli DealBus sur l'App Store et Google Play

La coque est dans ce dossier `mobile/`. Elle n'entre pas dans le build du site : Vercel l'ignore.
Elle affiche https://dealbus.fr/app, donc toute mise à jour du site arrive dans l'appli sans repasser par les stores.

## 1. Générer les projets natifs (sur un Mac pour iOS)

    cd mobile
    npm install
    npm run android
    npm run ios

Les versions de Capacitor dans `package.json` sont à mettre à jour vers la dernière version stable avant la première installation.

## 2. Identifiants à fournir

- Identifiant de l'appli : `fr.dealbus.app` (modifiable dans `capacitor.config.ts` avant de générer les projets).
- Icône 1024 × 1024 et écran de démarrage aux couleurs DealBus.
- iOS : équipe Apple, certificat de distribution et profil de provisionnement.
- Android : fichier de signature (keystore) et son mot de passe, à garder en lieu sûr.

## 3. Ce qu'Apple regarde de près

- **Appli trop proche d'un site (règle 4.2).** Une coque seule risque le refus, comme pour WayPilot.
  À ajouter avant l'envoi : notifications (nouvelle offre, réservation à valider, alerte retour à vide)
  et verrouillage par Face ID. Les notifications demandent une clé APNs côté Apple et un projet Firebase côté Android.
- **Abonnement à 9,99 € (règle 3.1).** Apple peut exiger son propre système de paiement pour un abonnement
  numérique vendu dans l'appli. Sur iPhone, le bouton d'abonnement est donc masqué dans la coque :
  le transporteur s'abonne sur dealbus.fr. Les frais de service liés à un transport réel passent par Stripe sans difficulté.
- **Compte de démonstration.** Apple demande un compte client et un compte transporteur de test pour sa vérification.
- **Suppression de compte.** L'appli doit permettre de demander la suppression du compte. Elle existe côté transporteur,
  à vérifier côté client.

## 4. Fiches des stores

- Nom : DealBus
- Sous-titre : Autocar avec chauffeur pour les groupes
- Catégorie : Voyages
- Politique de confidentialité : adresse de la page correspondante sur dealbus.fr
- Captures d'écran : accueil, retours à vide, offres reçues, espace transporteur

## 5. Envoi

Un modèle de configuration Codemagic est fourni dans `codemagic.exemple.yaml`.
Il n'a pas été exécuté : il est à adapter à tes comptes avant le premier build.
