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
  const [ailleurs, setAilleurs] = useState(false);
  const [prise, setPrise] = useState("");
  const [depose, setDepose] = useState("");
  const router = useRouter();

  async function reserver() {
    setSaving(true);
    setError(null);
    const r = await fetch("/api/retours/reserver", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ retour_id: retourId, prise_en_charge: ailleurs ? prise : "", depose: ailleurs ? depose : "" }),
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
      {perimetre > 0 && (ailleurs ? (
        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="label">Prise en charge (vide : {de})</label>
            <AddressInput value={prise} placeholder="Adresse ou ville en chemin" onChange={setPrise} onSelect={(x) => setPrise(x.label)} />
          </div>
          <div>
            <label className="label">Dépose (vide : {vers})</label>
            <AddressInput value={depose} placeholder="Adresse ou ville en chemin" onChange={setDepose} onSelect={(x) => setDepose(x.label)} />
          </div>
          <p className="sm:col-span-2 text-[12.5px] text-blanc-faint">À {perimetre} km du trajet au plus. Le prix ne change pas, le transporteur valide votre demande.</p>
        </div>
      ) : (
        <button type="button" className="block text-[13.5px] font-medium underline underline-offset-4 mb-3" onClick={() => setAilleurs(true)}>
          Demander un autre lieu de prise en charge ou de dépose
        </button>
      ))}
      <button className="btn-primary disabled:opacity-50" disabled={saving} onClick={reserver}>
        {saving ? "Envoi…" : statut === "refusee" ? "Redemander ce trajet →" : "Réserver ce trajet →"}
      </button>
      {error && (
        <p className="font-mono text-xs text-[#C2410C] mt-2">{error}</p>
      )}
    </div>
  );
}
