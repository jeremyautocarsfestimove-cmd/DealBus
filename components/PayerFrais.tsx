"use client";

import { useState } from "react";
import { calculFrais, euros, GRILLE_ANNULATION } from "@/lib/frais";

// Réservation avec paiement en ligne des frais de service DealBus.
// Le client voit le détail, la grille d'annulation, coche les deux consentements, puis part payer chez Stripe.
export function PayerFrais({ cible, id, prixTransport, bouton = "Payer les frais et réserver" }: {
  cible: "offre" | "retour";
  id: string;
  prixTransport: number;
  bouton?: string;
}) {
  const f = calculFrais(prixTransport);
  const [ouvert, setOuvert] = useState(false);
  const [renonciation, setRenonciation] = useState(false);
  const [conditions, setConditions] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function payer() {
    setErreur(null);
    if (!renonciation || !conditions) { setErreur("Cochez les deux cases pour continuer."); return; }
    setBusy(true);
    const r = await fetch("/api/paiement/frais", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cible, id, renonciation, conditions }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.url) { setErreur(d.error ?? "Le paiement n'a pas pu s'ouvrir."); setBusy(false); return; }
    window.location.href = d.url;
  }

  if (!ouvert) {
    return (
      <button type="button" className="btn-primary w-full" onClick={() => setOuvert(true)}>
        Réserver · {euros(f.total)}
      </button>
    );
  }

  return (
    <div className="border border-ligne-strong rounded-lg p-4 space-y-4 text-left">
      <div className="text-[14px] space-y-1.5">
        <div className="flex justify-between gap-3"><span>Transport, à régler au transporteur</span><b className="font-mono">{euros(prixTransport)}</b></div>
        <div className="flex justify-between gap-3"><span>Frais de service DealBus, à payer maintenant</span><b className="font-mono">{euros(f.ttc)}</b></div>
        <p className="text-[12px] text-blanc-faint">{f.taux} % du prix du transport, soit {euros(f.ht)} HT et {euros(f.tva)} de TVA. Ces frais ne sont pas remboursables.</p>
        <div className="flex justify-between gap-3 border-t border-ligne pt-2"><span>Total</span><b className="font-mono text-[17px]">{euros(f.total)}</b></div>
      </div>

      <div className="text-[13px]">
        <p className="font-semibold mb-1.5">Si vous annulez le transport</p>
        <ul className="space-y-1">
          {GRILLE_ANNULATION.map((g) => (
            <li key={g.quand} className="flex justify-between gap-3 text-blanc-dim"><span>{g.quand}</span><span className="text-right font-medium text-blanc">{g.du}</span></li>
          ))}
        </ul>
        <p className="text-[12px] text-blanc-faint mt-2">Si le transporteur annule, votre demande est relancée sans nouveaux frais. Tout litige sur le transport se règle avec lui.</p>
      </div>

      <label className="flex items-start gap-2.5 text-[13px] cursor-pointer">
        <input type="checkbox" className="mt-0.5 w-4 h-4 flex-none" checked={renonciation} onChange={(e) => setRenonciation(e.target.checked)} />
        <span>Je demande la mise en relation immédiate avec le transporteur et je renonce à mon droit de rétractation sur les frais de service.</span>
      </label>
      <label className="flex items-start gap-2.5 text-[13px] cursor-pointer">
        <input type="checkbox" className="mt-0.5 w-4 h-4 flex-none" checked={conditions} onChange={(e) => setConditions(e.target.checked)} />
        <span>J&apos;accepte les conditions d&apos;annulation ci-dessus et les <a href="/cgu" target="_blank" className="underline">CGU de DealBus</a>.</span>
      </label>

      {erreur && <p className="text-[13px] text-[#C2410C]" role="alert">{erreur}</p>}
      <div className="flex gap-2.5">
        <button type="button" className="btn-ghost" onClick={() => { setOuvert(false); setErreur(null); }}>Retour</button>
        <button type="button" className="btn-primary flex-1 disabled:opacity-50" disabled={busy} onClick={payer}>
          {busy ? "Ouverture du paiement…" : `${bouton} · ${euros(f.ttc)}`}
        </button>
      </div>
      <p className="text-[12px] text-blanc-faint">Paiement sécurisé par Stripe. Le nom et les coordonnées du transporteur s&apos;affichent dès le paiement.</p>
    </div>
  );
}
