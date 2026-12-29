"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";
import { SupprimerMotifSite } from "@/components/SupprimerMotif";
import { MOTIFS_RESERVATION } from "@/lib/motifs";

type Statut = "idle" | "en_attente" | "validee" | "refusee";

export function ReserverRetourButton({
  retourId,
  initialStatut = "idle",
  perimetre = 0,
  de = "",
  vers = "",
}: {
  retourId: string;
  initialStatut?: Statut;
  perimetre?: number;
  de?: string;
  vers?: string;
}) {
  const [statut, setStatut] = useState<Statut>(initialStatut);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prise, setPrise] = useState("");
  const [depose, setDepose] = useState("");
  const router = useRouter();

  async function reserver() {
    setSaving(true);
    setError(null);
    const r = await fetch("/api/retours/reserver", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ retour_id: retourId, prise_en_charge: prise, depose }),
    }).catch(() => null);
    if (r?.status === 401) { router.push("/login?next=/retours"); return; }
    const j = r ? await r.json().catch(() => ({})) : {};
    setSaving(false);
    if (!r?.ok) { setError(j.error ?? "Trajet indisponible."); return; }
    // Le transporteur est prévenu aussitôt (notification et e-mail)
    if (j.id && j.statut === "en_attente") {
      fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "reservation", id: j.id }) }).catch(() => {});
    }
    setStatut("en_attente");
  }

  if (statut === "validee") {
    return (
      <span className="font-mono text-[12.5px] text-vert flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-vert" />
        Réservation confirmée ✓ — le transporteur va vous contacter
      </span>
    );
  }

  if (statut === "en_attente") {
    return (
      <div>
        <span className="font-mono text-[12.5px] text-blanc-dim flex items-center gap-2 mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-ambre" />
          En attente de validation du transporteur
        </span>
        <SupprimerMotifSite url="/api/retours/gerer" corps={{ action: "annuler_reservation", retour_id: retourId }} motifs={MOTIFS_RESERVATION} bouton="Modifier ou retirer ma demande" valider="Retirer ma demande"
          aide="Votre demande est retirée et le transporteur est prévenu. Vous pourrez la refaire aussitôt, avec un autre lieu si besoin." />
      </div>
    );
  }

  return (
    <div>
      {statut === "refusee" && (
        <p className="font-mono text-xs text-blanc-faint mb-2.5">
          Votre demande n&apos;a pas été retenue — vous pouvez retenter tant que le trajet est disponible.
        </p>
      )}
      {perimetre > 0 && (
        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          <p className="sm:col-span-2 text-[13.5px]"><strong>Où vous prendre et vous déposer ?</strong> Le transporteur accepte un autre lieu jusqu&apos;à {perimetre} km de son trajet, au même prix.</p>
          <div>
            <label className="label">Prise en charge</label>
            <AddressInput value={prise} placeholder={`${de} (par défaut)`} onChange={setPrise} onSelect={(x) => setPrise(x.label)} />
          </div>
          <div>
            <label className="label">Dépose</label>
            <AddressInput value={depose} placeholder={`${vers} (par défaut)`} onChange={setDepose} onSelect={(x) => setDepose(x.label)} />
          </div>
        </div>
      )}
      <button className="btn-primary disabled:opacity-50" disabled={saving} onClick={reserver}>
        {saving ? "Envoi…" : statut === "refusee" ? "Redemander ce trajet →" : "Réserver ce trajet →"}
      </button>
      {error && (
        <p className="font-mono text-xs text-[#C2410C] mt-2">{error}</p>
      )}
    </div>
  );
}
