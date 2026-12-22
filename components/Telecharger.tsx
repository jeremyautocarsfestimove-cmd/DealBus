import { LIEN_APP_STORE, LIEN_PLAY_STORE } from "@/lib/vitrine";

// Écran affiché sur le site quand une page ne se gère plus que dans l'appli.
export function Telecharger({ pro = false }: { pro?: boolean }) {
  return (
    <main className="max-w-xl mx-auto px-7 py-16 text-center">
      <p className="eyebrow mb-4">L&apos;appli DealBus</p>
      <h1 className="h-display text-4xl mb-4">{pro ? "Votre espace transporteur est dans l'appli." : "La suite se passe dans l'appli."}</h1>
      <p className="text-blanc-dim mb-8">
        {pro
          ? "Demandes de votre secteur, offres, missions et retours à vide : tout se gère depuis l'appli DealBus, avec une notification à chaque nouvelle demande."
          : "Vos demandes, les offres reçues et vos réservations se suivent depuis l'appli DealBus, avec une notification à chaque nouvelle offre."}
      </p>
      {LIEN_APP_STORE || LIEN_PLAY_STORE ? (
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {LIEN_APP_STORE && <a className="btn-primary" href={LIEN_APP_STORE}>Télécharger sur l&apos;App Store</a>}
          {LIEN_PLAY_STORE && <a className="btn-primary" href={LIEN_PLAY_STORE}>Télécharger sur Google Play</a>}
        </div>
      ) : (
        <p className="font-semibold">Disponible sur l&apos;App Store et sur Google Play.</p>
      )}
      <p className="text-sm text-blanc-faint mt-8">Connectez-vous dans l&apos;appli avec la même adresse e-mail et le même mot de passe.</p>
      {!pro && <p className="text-sm mt-4"><a className="underline" href="/demande">Faire une nouvelle demande de devis</a></p>}
    </main>
  );
}
