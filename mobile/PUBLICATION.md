# Publier DealBus sur l'App Store et Google Play

État au 22 décembre 2026. Les règles des stores changent : chaque point daté est à revérifier le jour de l'envoi.

## Où on en est

| Élément | État |
| --- | --- |
| Coque de l'appli (`mobile/`, Capacitor 9) | Prête, jamais compilée |
| Icône, écran de démarrage (`mobile/assets/`) | Prêts |
| Captures d'écran et visuel Google Play (`mobile/stores/`) | Prêts en version maquette, à refaire depuis la vraie appli avant l'envoi |
| Textes des fiches (`FICHES-STORES.md`) | Prêts, à relire |
| Écrans de l'appli au nouveau design | 9 sur une quarantaine, sur la branche `appli-dealbus` |
| Appli en ligne sur dealbus.fr/app | Non : la branche n'est pas fusionnée |
| Comptes développeur Apple et Google | À ouvrir |

## 1. Comptes développeur : décision du 22 décembre 2026

DealBus est publiée sur les comptes existants, puis transférée vers les comptes de la société éditrice quand elle sera fixée.
Apple et Google permettent tous deux de transférer une appli d'un compte à un autre.

- **Google Play** : compte Organisation « WayPilot Enterprise ». Surtout pas le compte personnel, soumis au test fermé de 12 testeurs pendant 14 jours.
  Nom de développeur affiché sur la fiche : « WayPilot Enterprise ».
- **Apple** : compte actuel, encore de type Individuel. Vendeur affiché : le nom du titulaire.
  La conversion en compte Organisation (D-U-N-S déjà obtenu) changera ce nom pour toutes les applis du compte.

À faire par le titulaire des comptes :

1. App Store Connect : créer l'identifiant `fr.dealbus.app`, puis la fiche de l'appli « DealBus ».
2. Google Play Console (compte Organisation) : créer l'appli « DealBus », package `fr.dealbus.app`.
3. Firebase : un projet dédié à DealBus, avec l'appli iOS et l'appli Android. Ne pas réutiliser celui de WayPilot, pour ne pas mêler les notifications.
4. Codemagic : ajouter le dépôt DealBus et les fichiers de signature (certificat Apple, keystore Android neuf).
5. Changer la clé secrète Supabase et passer le dépôt GitHub en privé, avant toute publication.

## 1 bis. Le site devient une vitrine : décision du 22 décembre 2026

Quand les applis seront téléchargeables, dealbus.fr ne garde que la vitrine. Le reste (demandes, offres, réservation, compte, espace transporteur) se gère dans l'appli, et le site renvoie vers les stores.

Choix retenu : vitrine + demande de devis.

- Restent sur le site : la présentation, la demande de devis, la présentation et l'inscription des transporteurs, la connexion, le mot de passe oublié, les CGU, l'aide, l'administration.
- Passent dans l'appli seulement : mes demandes et les offres, la réservation, les retours à vide, le compte, tout l'espace transporteur connecté.
- Hors de l'appli, ces pages affichent l'écran « Téléchargez l'appli ».

Pour basculer, dans les variables d'environnement Vercel de la production :

- `NEXT_PUBLIC_VITRINE=1`
- `NEXT_PUBLIC_APP_STORE_URL` et `NEXT_PUBLIC_PLAY_STORE_URL` : les liens des deux fiches

À faire avant de basculer : que les liens des e-mails (nouvelle offre, réservation) ouvrent l'appli quand elle est installée (liens universels iOS et App Links Android).

## 2. Ce qui bloque l'envoi côté appli

- **Mettre l'appli en ligne.** La coque ouvre `https://dealbus.fr/app`. Tant que la branche `appli-dealbus` n'est pas en production, l'appli n'affiche rien d'utile.
- **Finir les écrans** validés sur maquettes : connexion, demande de devis, réservation, côté transporteur, admin.
- **Paiement réel.** Stripe est en mode test. Passer en production après validation des CGU par l'avocat.

Fait le 22 décembre 2026, côté code, jamais essayé sur un téléphone :

- **Suppression de compte** dans Mon compte > Supprimer mon compte (client). Le transporteur garde sa demande de suppression dans Mon entreprise.
- **Notifications** : nouvelle offre, offre retenue, réservation à valider, autocar à prix réduit sur une alerte.
- **Verrouillage par Face ID ou empreinte**, à activer dans Mon compte.

## 2 bis. Réglages natifs à faire au premier build

Notifications (Firebase Cloud Messaging) :

1. Créer un projet Firebase, y ajouter l'appli Android et l'appli iOS avec l'identifiant `fr.dealbus.app`.
2. Poser `google-services.json` dans `android/app/` et `GoogleService-Info.plist` dans le projet iOS.
3. Android, dans `android/app/src/main/AndroidManifest.xml`, à l'intérieur de `<application>` :

       <meta-data android:name="firebase_messaging_installation_id_enabled" android:value="true" />

   et une icône de notification blanche sur fond transparent (`default_notification_icon`).
4. iOS : activer « Push Notifications » dans les capacités, déposer la clé APNs dans Firebase, activer les identifiants d'installation
   comme l'indique la documentation de `@capacitor-firebase/messaging`. Le projet iOS doit utiliser Swift Package Manager.
5. Sur Vercel, variable `FIREBASE_SERVICE_ACCOUNT` : le contenu du fichier JSON du compte de service Firebase. Sans elle, aucune notification ne part.
6. Appliquer la migration `supabase/migrations/0036_appareils_push.sql`.

Face ID :

- iOS, dans `Info.plist` : `NSFaceIDUsageDescription` = « DealBus utilise Face ID pour déverrouiller l'appli. »
- Android : la permission `USE_BIOMETRIC` est ajoutée par le module.

## 3. Ce qu'Apple et Google regardent de près

- **Abonnement à 9,99 € (Apple, règle 3.1).** Un abonnement numérique vendu dans l'appli doit passer par l'achat intégré d'Apple.
  Sur iPhone, le bouton d'abonnement est donc masqué : le transporteur s'abonne sur dealbus.fr.
  Les frais de service, liés à un transport réel, passent par Stripe sans difficulté.
- **Comptes de démonstration.** Fournir à la vérification un compte client et un compte transporteur de test, avec des données d'exemple.
- **Données personnelles.** Les deux stores demandent la liste des données collectées (voir `FICHES-STORES.md`) et une page de politique de confidentialité en ligne.
- **Versions techniques.** Apple : compilation avec Xcode 26 ou plus récent. Google : cible Android 16 (niveau d'API 36). Capacitor 9 les couvre, à confirmer au premier build.

## 4. Compiler

    cd mobile
    npm install
    npm run android      # crée le projet Android
    npm run ios          # crée le projet iOS (sur un Mac, ou via Codemagic)
    npm run ressources   # pose l'icône et l'écran de démarrage dans les deux projets

- Identifiant de l'appli : `fr.dealbus.app` (à changer dans `capacitor.config.ts` avant de créer les projets, plus après).
- Android : le fichier de signature (keystore) et son mot de passe sont à garder en lieu sûr. Perdu, il empêche toute mise à jour.
- Sans Mac : le modèle `codemagic.exemple.yaml` compile et envoie les deux versions. Il n'a jamais été exécuté.

## 5. Ordre conseillé

1. Lancer le D-U-N-S et les deux comptes (toi).
2. Finir les écrans, la suppression de compte, les notifications et Face ID (code).
3. Fusionner en production, passer Stripe en réel.
4. Premier build, test interne sur ton téléphone (TestFlight et test interne Google Play).
5. Refaire les captures depuis la vraie appli, remplir les fiches, envoyer en vérification.
