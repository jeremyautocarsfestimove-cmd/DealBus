"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AddressInput } from "@/components/AddressInput";
import { createClient } from "@/lib/supabase/client";
import { ORGANISMES, MOTIFS, EQUIPEMENTS, analyser, completude, eur } from "@/lib/assistant-demande";
import { fourchetteBareme, type Fourchette } from "@/lib/calibration-prix";
import { calculFrais, fraisPayesParClient } from "@/lib/frais";
import { ENGAGEMENT_TEXTE } from "@/lib/engagement";
import { departementDepuisAdresse } from "@/lib/departement";
import { CLE_MODE_APP } from "@/components/AppNav";
import { EcranOk, Ic, Suivi } from "../ok";
import { Liste, Option } from "../liste";

const CLE_BROUILLON = "dealbus_devis";
const VIDE = {
  type_trajet: "aller_retour", depart_adresse: "", depart_departement: "", arrivee_adresse: "",
  date_aller: "", heure_aller: "", date_retour: "", heure_retour: "", passagers: "",
  vehicule_utilise_sur_place: false, sur_place_repondu: false,
  organisme: "", motif: "", equipements: [] as string[], precisions: "",
};
type Form = typeof VIDE;
const TYPES = [["aller_retour", "Aller-retour"], ["aller_simple", "Aller simple"], ["circuit", "Circuit"]] as const;
const libType = (t: string) => TYPES.find(([id]) => id === t)?.[1].toLowerCase() ?? "";
const jourLong = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : "");

export function FormDevis() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();
  const [etape, setEtape] = useState<1 | 2 | 3 | "code" | "ok">(1);
  const [form, setForm] = useState<Form>({
    ...VIDE,
    type_trajet: params.get("type") ?? "aller_retour",
    depart_adresse: params.get("de") ?? "", depart_departement: params.get("dept") ?? "", arrivee_adresse: params.get("vers") ?? "",
    date_aller: params.get("date_aller") ?? "", date_retour: params.get("date_retour") ?? "", passagers: params.get("passagers") ?? "",
  });
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeEmail, setCodeEmail] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const basculer = (nom: string) => setOuverte((o) => (o === nom ? null : nom));
  const passagers = Number(form.passagers) || 0;
  const allerSimple = form.type_trajet === "aller_simple";
  const modifierId = params.get("modifier");

  // Modification : la demande existante est rechargée (seul son client y accède)
  useEffect(() => {
    if (!modifierId) return;
    let actif = true;
    (async () => {
      const { data: d } = await supabase.from("demandes").select("*").eq("id", modifierId).maybeSingle();
      if (!actif) return;
      if (!d || d.statut !== "ouverte") { setErreur("Cette demande n'est plus modifiable."); return; }
      setForm({
        type_trajet: d.type_trajet, depart_adresse: d.depart_adresse, depart_departement: d.depart_departement ?? "", arrivee_adresse: d.arrivee_adresse,
        date_aller: String(d.date_aller), heure_aller: d.heure_aller ? String(d.heure_aller).slice(0, 5) : "",
        date_retour: d.date_retour ? String(d.date_retour) : "", heure_retour: d.heure_retour ? String(d.heure_retour).slice(0, 5) : "",
        passagers: String(d.passagers), vehicule_utilise_sur_place: !!d.vehicule_utilise_sur_place, sur_place_repondu: !!d.sur_place_repondu,
        organisme: d.organisme ?? "", motif: d.motif ?? "", equipements: d.equipements ?? [], precisions: d.precisions ?? "",
      });
    })();
    return () => { actif = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modifierId]);

  // L'appli est en plein écran ici ; un brouillon mis de côté avant la connexion est repris à l'étape 3
  useEffect(() => {
    try { localStorage.setItem(CLE_MODE_APP, "1"); } catch { /* stockage indisponible */ }
    window.dispatchEvent(new Event("dealbus-mode-app"));
    if (!params.has("reprise")) return;
    try {
      const b = JSON.parse(sessionStorage.getItem(CLE_BROUILLON) ?? "null");
      if (b) { setForm({ ...VIDE, ...b }); setEtape(3); }
    } catch { /* brouillon illisible */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kilométrage, dès que les deux adresses sont posées
  const [km, setKm] = useState<number | null>(null);
  const [routeMin, setRouteMin] = useState<number | null>(null);
  useEffect(() => {
    const de = form.depart_adresse.trim(), vers = form.arrivee_adresse.trim();
    if (de.length < 4 || vers.length < 4) { setKm(null); return; }
    let actif = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/itineraire?depart=${encodeURIComponent(de)}&arrivee=${encodeURIComponent(vers)}`);
        const j = await r.json();
        if (!actif) return;
        if (r.ok && j.km) { setKm(Number(j.km)); setRouteMin(j.minutes ? Number(j.minutes) : null); } else { setKm(null); setRouteMin(null); }
      } catch { if (actif) { setKm(null); setRouteMin(null); } }
    }, 700);
    return () => { actif = false; clearTimeout(t); };
  }, [form.depart_adresse, form.arrivee_adresse]);

  const analyse = analyser({
    type_trajet: form.type_trajet, km, routeMin, date_aller: form.date_aller, heure_aller: form.heure_aller,
    date_retour: form.date_retour, heure_retour: form.heure_retour, passagers, vehicule_utilise_sur_place: form.vehicule_utilise_sur_place,
  });
  const { score } = completude({ ...form, heure_arrivee: "" });

  // Fourchette : prix au km observé sur les devis des transporteurs, sinon barème
  const [fDevis, setFDevis] = useState<Fourchette | null>(null);
  useEffect(() => {
    if (!km) { setFDevis(null); return; }
    let actif = true;
    fetch(`/api/calibration-prix?km=${km}&type=${form.type_trajet}&passagers=${passagers || 1}`)
      .then((r) => (r.ok ? r.json() : null)).then((f) => { if (actif) setFDevis(f); }).catch(() => { if (actif) setFDevis(null); });
    return () => { actif = false; };
  }, [km, form.type_trajet, passagers]);
  const fourchette = fDevis ?? fourchetteBareme(analyse);
  const avecFrais = fraisPayesParClient(form.organisme);
  const prix = (n: number) => eur(avecFrais ? calculFrais(n).total : n);

  function erreurEtape(n: number): string | null {
    if (n === 1) {
      if (!form.depart_adresse.trim() || !form.arrivee_adresse.trim()) return "Indiquez le départ et la destination.";
    }
    if (n === 2) {
      if (!form.date_aller) return "Indiquez la date de départ.";
      if (!allerSimple && !form.date_retour) return "Indiquez la date de retour.";
      if (form.date_retour && form.date_retour < form.date_aller) return "La date de retour est avant la date d'aller.";
      if (!allerSimple && form.date_retour === form.date_aller && form.heure_aller && form.heure_retour && form.heure_retour <= form.heure_aller) return "Le retour part avant l'aller : vérifiez l'heure du retour.";
      if (analyse.horairesIncoherents) return "Le retour part avant l'arrivée estimée à destination : vérifiez l'heure du retour, ou la date s'il y a une nuit sur place.";
      if (!(passagers > 0)) return "Indiquez le nombre de passagers.";
      if (!form.organisme) return "Dites-nous pour qui vous organisez ce déplacement.";
    }
    return null;
  }
  function continuer() {
    const e = erreurEtape(etape as number);
    if (e) { setErreur(e); return; }
    setErreur(null); setOuverte(null);
    setEtape(((etape as number) + 1) as 2 | 3);
    window.scrollTo(0, 0);
  }
  const reculer = () => { setErreur(null); setOuverte(null); setEtape(((etape as number) - 1) as 1 | 2); window.scrollTo(0, 0); };

  async function demanderCode(uid: string) {
    setErreur(null);
    const res = await fetch("/api/demandes/engagement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "envoyer" }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    setUserId(uid); setCodeEmail(j.email ?? ""); setEtape("code"); window.scrollTo(0, 0);
    if (!res.ok) setErreur(j.error ?? "Le code n'a pas pu être envoyé.");
  }

  async function envoyer() {
    const e = erreurEtape(1) ?? erreurEtape(2);
    if (e) { setErreur(e); return; }
    setBusy(true); setErreur(null);
    if (modifierId) {
      const departement = form.depart_departement || await departementDepuisAdresse(form.depart_adresse).catch(() => "");
      const res = await fetch("/api/demandes/modifier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "modifier", demande_id: modifierId, champs: {
        type_trajet: form.type_trajet, depart_adresse: form.depart_adresse, depart_departement: departement, arrivee_adresse: form.arrivee_adresse,
        date_aller: form.date_aller, heure_aller: form.heure_aller || null, date_retour: allerSimple ? null : form.date_retour || null, heure_retour: allerSimple ? null : form.heure_retour || null,
        passagers, vehicule_utilise_sur_place: form.vehicule_utilise_sur_place, sur_place_repondu: form.sur_place_repondu,
        organisme: form.organisme || null, motif: form.motif || null, equipements: form.equipements, precisions: form.precisions.trim() || null, completude: score,
      } }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setErreur(j.error ?? "La demande n'a pas pu être modifiée."); setBusy(false); return; }
      router.push(`/app/demandes/${modifierId}`); router.refresh();
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      // Pas encore de compte : la demande est mise de côté, et reprise juste après la connexion
      try { sessionStorage.setItem(CLE_BROUILLON, JSON.stringify(form)); } catch { /* stockage indisponible */ }
      router.push(`/app/connexion?vue=inscription&next=${encodeURIComponent("/app/devis?reprise=1")}`);
      return;
    }
    await demanderCode(user.id);
  }

  async function valider() {
    if (!userId) return;
    setBusy(true); setErreur(null);
    const res = await fetch("/api/demandes/engagement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "valider", code }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErreur(j.error ?? "Code incorrect."); setBusy(false); return; }

    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("profiles").upsert({ id: userId, role: "client", ...(user?.email && { email: user.email }) }, { onConflict: "id", ignoreDuplicates: true });
    // Départ saisi sans choisir une suggestion : on retrouve le département nous-mêmes
    const departement = form.depart_departement || await departementDepuisAdresse(form.depart_adresse).catch(() => "");
    const { data: nouvelle, error } = await supabase.from("demandes").insert({
      client_id: userId, mode: "devis", type_trajet: form.type_trajet,
      depart_adresse: form.depart_adresse, depart_departement: departement, arrivee_adresse: form.arrivee_adresse,
      date_aller: form.date_aller, heure_aller: form.heure_aller || null,
      date_retour: allerSimple ? null : form.date_retour || null, heure_retour: allerSimple ? null : form.heure_retour || null,
      passagers, vehicule_utilise_sur_place: form.vehicule_utilise_sur_place, sur_place_repondu: form.sur_place_repondu,
      organisme: form.organisme || null, motif: form.motif || null, equipements: form.equipements,
      precisions: form.precisions.trim() || null, completude: score, ...(km && { distance_km: km }),
    }).select("id").single();
    if (error) { setErreur(error.message); setBusy(false); return; }
    if (nouvelle?.id) {
      const post = (url: string, corps: object) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => {});
      if (!km) post("/api/itineraire", { demande_id: nouvelle.id });
      // La preuve de validation est reliée à la demande avant la diffusion aux transporteurs
      await post("/api/demandes/engagement", { action: "rattacher", demande_id: nouvelle.id });
      post("/api/notify-demande", { demande_id: nouvelle.id });
    }
    try { sessionStorage.removeItem(CLE_BROUILLON); } catch { /* stockage indisponible */ }
    setBusy(false); setEtape("ok"); window.scrollTo(0, 0);
  }

  const Barre = ({ n }: { n: 1 | 2 | 3 }) => (
    <>
      <div className="barre">
        {n === 1
          ? <button type="button" className="rb" aria-label="Fermer" onClick={() => router.push(modifierId ? `/app/demandes/${modifierId}` : "/app")}><Ic n="croix" /></button>
          : <button type="button" className="rb" aria-label="Retour" onClick={reculer}><Ic n="gauche" /></button>}
        <b>{modifierId ? "Modifier ma demande" : "Demande de devis"}</b><span className="dr">{n} sur 3</span>
      </div>
      <div className="avance"><i style={{ width: `${Math.round((n / 3) * 100)}%` }} /></div>
    </>
  );

  if (etape === "ok") {
    return (
      <>
        <EcranOk titre="Demande envoyée" texte="Les transporteurs de votre région la reçoivent. Vous êtes prévenu à chaque offre.">
          <div className="recapd">
            <span className="t">{form.depart_adresse} <i>→</i> {form.arrivee_adresse}</span>
            <span className="s">{jourLong(form.date_aller)} · {passagers} passagers · {libType(form.type_trajet)}</span>
            <Suivi etape={0} />
          </div>
        </EcranOk>
        <div className="pied">
          <Link href="/app/demandes" className="btn">Voir mes demandes</Link>
          <button type="button" className="btn clair" onClick={() => { setForm(VIDE); setCode(""); setEtape(1); window.scrollTo(0, 0); }}>Faire une autre demande</button>
        </div>
      </>
    );
  }

  if (etape === "code") {
    return (
      <>
        <div className="barre">
          <button type="button" className="rb" aria-label="Retour" onClick={() => { setErreur(null); setEtape(3); }}><Ic n="gauche" /></button>
          <b>Demande de devis</b><span className="dr" />
        </div>
        <main className="corps">
          <h1 className="q">Le code reçu par e-mail</h1>
          <p className="s">{codeEmail ? `Un code à 6 chiffres vient d'être envoyé à ${codeEmail}.` : "Un code à 6 chiffres vous est envoyé par e-mail."} Pensez à regarder vos courriers indésirables.</p>
          <label className="champ"><small>Code de validation</small>
            <input className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </label>
          <p className="s">{ENGAGEMENT_TEXTE}</p>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <button type="button" className="oubli" disabled={busy} onClick={() => { setCode(""); setBusy(true); if (userId) demanderCode(userId); }}>Je n&apos;ai rien reçu, renvoyer un code</button>
        </main>
        <div className="pied"><button type="button" className="btn" disabled={busy || code.length !== 6} onClick={valider}>{busy ? "Envoi…" : "Valider et envoyer"}</button></div>
      </>
    );
  }

  if (etape === 1) {
    return (
      <>
        <Barre n={1} />
        <main className="corps">
          <h1 className="q">Quel est votre trajet ?</h1>
          <div className="trajet">
            <div className="champ"><small>Départ</small>
              <AddressInput value={form.depart_adresse} placeholder="Ville ou adresse de départ"
                onChange={(v) => setForm((f) => ({ ...f, depart_adresse: v, depart_departement: "" }))}
                onSelect={(s) => setForm((f) => ({ ...f, depart_adresse: s.label, depart_departement: s.dept }))} />
            </div>
            <div className="champ"><small>Destination</small>
              <AddressInput value={form.arrivee_adresse} placeholder="France ou étranger" mode="international" onChange={(v) => set("arrivee_adresse", v)} />
            </div>
            <button type="button" className="inv" aria-label="Inverser le départ et la destination"
              onClick={() => setForm((f) => ({ ...f, depart_adresse: f.arrivee_adresse, arrivee_adresse: f.depart_adresse, depart_departement: "" }))}><Ic n="inverse" /></button>
          </div>
          <p className="lab">Type de trajet</p>
          <div className="choix">
            {TYPES.map(([id, nom]) => <button key={id} type="button" aria-pressed={form.type_trajet === id} className={form.type_trajet === id ? "on" : ""} onClick={() => set("type_trajet", id)}>{nom}</button>)}
          </div>
          {!allerSimple && (
            <>
              <p className="lab">Sur place, l&apos;autocar</p>
              <div className="choix deux">
                <button type="button" aria-pressed={form.sur_place_repondu && !form.vehicule_utilise_sur_place} className={form.sur_place_repondu && !form.vehicule_utilise_sur_place ? "on" : ""}
                  onClick={() => setForm((f) => ({ ...f, vehicule_utilise_sur_place: false, sur_place_repondu: true }))}>Dépose puis revient</button>
                <button type="button" aria-pressed={form.sur_place_repondu && form.vehicule_utilise_sur_place} className={form.sur_place_repondu && form.vehicule_utilise_sur_place ? "on" : ""}
                  onClick={() => setForm((f) => ({ ...f, vehicule_utilise_sur_place: true, sur_place_repondu: true }))}>Reste avec le groupe</button>
              </div>
              <p className="aide">S&apos;il reste avec vous pour des déplacements sur place, le prix en tient compte.</p>
            </>
          )}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </main>
        <div className="pied"><button type="button" className="btn" onClick={continuer}>Continuer</button></div>
      </>
    );
  }

  if (etape === 2) {
    return (
      <>
        <Barre n={2} />
        <main className="corps">
          <h1 className="q">Quand, et à combien ?</h1>
          <div className={allerSimple ? "" : "duo"}>
            <div className="champ"><small>Aller</small>
              <input type="date" aria-label="Date de l'aller" value={form.date_aller} onChange={(e) => set("date_aller", e.target.value)} />
              <input type="time" aria-label="Heure de départ de l'aller" className="h" value={form.heure_aller} onChange={(e) => set("heure_aller", e.target.value)} />
            </div>
            {!allerSimple && (
              <div className="champ"><small>{form.type_trajet === "circuit" ? "Fin du circuit" : "Retour"}</small>
                <input type="date" aria-label="Date du retour" min={form.date_aller || undefined} value={form.date_retour} onChange={(e) => set("date_retour", e.target.value)} />
                <input type="time" aria-label="Heure de départ du retour" className="h" value={form.heure_retour} onChange={(e) => set("heure_retour", e.target.value)} />
              </div>
            )}
          </div>
          <div className="champ compteur">
            <label><small>Passagers</small><input type="number" inputMode="numeric" min={1} max={500} placeholder="45" value={form.passagers} onChange={(e) => set("passagers", e.target.value)} aria-label="Nombre de passagers" /></label>
            <span className="pm">
              <i role="button" aria-label="Un passager de moins" onClick={() => set("passagers", String(Math.max(1, passagers - 1)))}>−</i>
              <i role="button" aria-label="Un passager de plus" onClick={() => set("passagers", String(Math.min(500, passagers + 1)))}>+</i>
            </span>
          </div>
          <Liste titre="Vous êtes" valeur={ORGANISMES.find((o) => o.id === form.organisme)?.label ?? ""} vide="Choisir" ouverte={ouverte === "organisme"} basculer={() => basculer("organisme")}>
            {ORGANISMES.map((o) => <Option key={o.id} on={form.organisme === o.id} choisir={() => { set("organisme", o.id); setOuverte(null); }}>{o.label}</Option>)}
          </Liste>
          <Liste titre="Pour quelle occasion" valeur={form.motif} vide="Choisir (facultatif)" ouverte={ouverte === "motif"} basculer={() => basculer("motif")}>
            {MOTIFS.map((m) => <Option key={m} on={form.motif === m} choisir={() => { set("motif", form.motif === m ? "" : m); setOuverte(null); }}>{m}</Option>)}
          </Liste>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </main>
        <div className="pied"><button type="button" className="btn" onClick={continuer}>Continuer</button></div>
      </>
    );
  }

  const equipements = form.equipements.map((id) => EQUIPEMENTS.find((e) => e.id === id)?.label).filter(Boolean).join(", ");
  return (
    <>
      <Barre n={3} />
      <main className="corps">
        <h1 className="q">Un dernier détail ?</h1>
        <Liste titre="À bord, vous avez besoin de" valeur={equipements} vide="Rien de particulier" ouverte={ouverte === "equipements"} basculer={() => basculer("equipements")}>
          {EQUIPEMENTS.map((e) => {
            const on = form.equipements.includes(e.id);
            return <Option key={e.id} on={on} choisir={() => set("equipements", on ? form.equipements.filter((x) => x !== e.id) : [...form.equipements, e.id])}>{e.label}</Option>;
          })}
        </Liste>
        <label className="zone"><small>Précisions pour les transporteurs (facultatif)</small>
          <textarea rows={3} placeholder="Arrêt prévu, matériel à transporter…" value={form.precisions} onChange={(e) => set("precisions", e.target.value)} />
        </label>
        {fourchette && (
          <div className="estim">
            <span className="s">Estimation {libType(form.type_trajet)}{avecFrais ? ", frais de service inclus" : ""}</span>
            <span className="px">{prix(fourchette.min)} à {prix(fourchette.max)}</span>
            <span className="s">{fourchette.source === "devis" ? "Calculée sur les devis déjà envoyés par les transporteurs." : "Calculée sur un barème."} Les offres que vous recevez sont fermes.</span>
          </div>
        )}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied">
        <button type="button" className="btn" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : modifierId ? "Enregistrer les modifications" : "Envoyer ma demande"}</button>
        <p className="s c">{modifierId ? "Les transporteurs de votre zone voient la version mise à jour." : "Gratuit et sans engagement. Votre identité reste masquée jusqu'à votre choix."}</p>
      </div>
    </>
  );
}
