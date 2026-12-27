import type { CapacitorConfig } from "@capacitor/cli";

// Coque native de DealBus. Elle charge le site en mode appli :
// /app active la barre de menu flottante puis envoie vers l'espace du compte connecté.
// L'agent utilisateur « DealBusApp » permet au site de reconnaître la coque.
// DEALBUS_URL : adresse chargée par la coque. Sans elle, le site en production.
// Depuis le 27/12/2026, la coque charge le site en production (dealbus.fr/app).
const adresse = process.env.DEALBUS_URL || "https://dealbus.fr/app";

const config: CapacitorConfig = {
  appId: "fr.dealbus.app",
  appName: "DealBus",
  webDir: "www",
  appendUserAgent: " DealBusApp/1.0",
  server: {
    url: adresse,
    cleartext: false,
    // Le paiement Stripe s'ouvre dans la coque puis revient sur dealbus.fr
    allowNavigation: ["dealbus.fr", "*.dealbus.fr", new URL(adresse).hostname, "checkout.stripe.com", "billing.stripe.com"],
  },
  // Plein écran : aucune marge ajoutée par la coque, les écrans gèrent l'encoche et la barre d'accueil.
  backgroundColor: "#EEF0F2",
  ios: { contentInset: "never" },
  // Android : l'appli occupe tout l'écran (comme sur iPhone), heure et batterie en noir sur le fond clair.
  // Réglage posé seulement pour le build Android, pour ne rien changer au build iOS déjà validé.
  ...(process.env.DEALBUS_PLATEFORME === "android"
    ? { plugins: { SystemBars: { insetsHandling: "native", initialViewportFitValueHint: "cover", style: "LIGHT" } } }
    : {}),
};

export default config;
