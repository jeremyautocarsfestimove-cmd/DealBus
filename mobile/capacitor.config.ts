import type { CapacitorConfig } from "@capacitor/cli";

// Coque native de DealBus. Elle charge le site en mode appli :
// /app active la barre de menu flottante puis envoie vers l'espace du compte connecté.
// L'agent utilisateur « DealBusApp » permet au site de reconnaître la coque.
const config: CapacitorConfig = {
  appId: "fr.dealbus.app",
  appName: "DealBus",
  webDir: "www",
  appendUserAgent: " DealBusApp/1.0",
  server: {
    url: "https://dealbus.fr/app",
    cleartext: false,
    // Le paiement Stripe s'ouvre dans la coque puis revient sur dealbus.fr
    allowNavigation: ["dealbus.fr", "*.dealbus.fr", "checkout.stripe.com", "billing.stripe.com"],
  },
  ios: { contentInset: "automatic" },
};

export default config;
