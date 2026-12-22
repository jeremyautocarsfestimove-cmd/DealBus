"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EcranOk, Ic } from "../../ok";
import { Liste, Option } from "../../liste";

const SECTEURS: [string, string, string][] = [
  ["autocariste", "Autocariste", "N° de licence de transport communautaire"],
  ["vtc", "VTC", "N° de carte professionnelle VTC"],
  ["taxi", "Taxi", "N° d'autorisation de stationnement"],
  ["loti", "Transport léger de voyageurs (LOTI)", "N° d'attestation LOTI"],
];
const VIDE = { secteur: "", departement_siege: "", raison_sociale: "", adresse: "", code_postal: "", ville: "", siren: "", licence_transport: "", zones: "", prenom: "", nom: "", telephone: "", email: "", password: "" };

export function FormInscription({ connecte, email, sansCommission }: { connecte: boolean; email: string; sansCommission: boolean }) {
  const supabase = createClient();
  const [etape, setEtape] = useState<1 | 2 | 3 | "ok">(1);
  const [form, setForm] = useState({ ...VIDE, email });
  const [ouverte, setOuverte] = useState(false);
  const [lu, setLu] = useState(false);
  const [cgu, setCgu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const set = (k: keyof typeof VIDE, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const secteur = SECTEURS.find(([id]) => id === form.secteur);
  const aller = (n: 1 | 2 | 3) => { setErreur(null); setEtape(n); window.scrollTo(0, 0); };

  async function envoyer() {
    setErreur(null);
    const requis = ["raison_sociale", "adresse", "code_postal", "ville", "siren", "licence_transport", "prenom", "nom", "telephone", "email"] as const;
    if (requis.some((k) => !form[k].trim())) { setErreur("Tous les champs sont à remplir."); return; }
    if (!/^\d{9}(\d{5})?$/.test(form.siren.replace(/\s/g, ""))) { setErreur("SIREN (9 chiffres) ou SIRET (14 chiffres) invalide."); return; }
    const zones = [...new Set(form.zones.split(/[,\s;/|]+/).map((z) => z.trim().toUpperCase()).filter(Boolean).map((z) => (/^\d$/.test(z) ? `0${z}` : z)).filter((z) => /^(\d{2,3}|2A|2B)$/.test(z)))];
    if (!zones.length) { setErreur("Indiquez au moins un département de prise en charge (par exemple 76, 2A, 974)."); return; }
    if (!connecte && form.password.length < 6) { setErreur("Mot de passe : 6 caractères au moins."); return; }
    if (!cgu) { setErreur("Acceptez les CGU pour terminer."); return; }

    setBusy(true);
    let userId: string, mail = form.email.trim();
    const { data: { user: existant } } = await supabase.auth.getUser();
    if (existant) { userId = existant.id; mail = existant.email ?? mail; }
    else {
      const { data, error } = await supabase.auth.signUp({ email: mail, password: form.password });
      if (error) { setErreur(error.message.toLowerCase().includes("already registered") ? "Un compte existe déjà avec cet e-mail. Connectez-vous d'abord, puis revenez à l'inscription." : error.message); setBusy(false); return; }
      if (!data.session) { setErreur("Ouvrez le lien de confirmation reçu par e-mail, puis revenez terminer l'inscription."); setBusy(false); return; }
      userId = data.session.user.id;
    }
    const nom = `${form.prenom.trim()} ${form.nom.trim()}`;
    const { error: e1 } = await supabase.from("profiles").upsert({ id: userId, role: "transporteur", nom, telephone: form.telephone.trim(), email: mail });
    if (e1) { setErreur(e1.message); setBusy(false); return; }
    const { error: e2 } = await supabase.from("transporteurs").insert({
      id: userId, secteur: form.secteur, raison_sociale: form.raison_sociale.trim(), siren: form.siren.replace(/\s/g, "").slice(0, 9),
      licence_transport: form.licence_transport.trim(), departement_siege: form.departement_siege.trim().toUpperCase() || form.code_postal.slice(0, 2),
    });
    if (e2) { setErreur(e2.message); setBusy(false); return; }
    // Preuve d'acceptation des CGU, puis alerte à l'administration (jamais bloquant)
    await fetch("/api/cgu/accepter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contexte: "inscription" }) }).catch(() => {});
    fetch("/api/notify-event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "inscription_transporteur", id: userId }) }).catch(() => {});
    await supabase.from("transporteur_zones").insert(zones.map((departement) => ({ transporteur_id: userId, departement })));
    try { localStorage.setItem("dealbus_nav", JSON.stringify({ n: nom, r: "transporteur" })); } catch { /* stockage indisponible */ }
    setBusy(false); setEtape("ok"); window.scrollTo(0, 0);
  }

  const Barre = ({ n }: { n: 1 | 2 | 3 }) => (
    <>
      <div className="barre">
        {n === 1 ? <Link href="/app/connexion?vue=inscription" className="rb" aria-label="Retour"><Ic n="gauche" /></Link>
          : <button type="button" className="rb" aria-label="Retour" onClick={() => aller((n - 1) as 1 | 2)}><Ic n="gauche" /></button>}
        <b>Inscription transporteur</b><span className="dr">{n} sur 3</span>
      </div>
      <div className="avance"><i style={{ width: `${Math.round((n / 3) * 100)}%` }} /></div>
    </>
  );
  const Champ = (k: keyof typeof VIDE, titre: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="champ"><small>{titre}</small><input value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} /></label>
  );

  if (etape === "ok") {
    return (
      <>
        <EcranOk titre="Inscription envoyée" texte="Nous vérifions votre titre d'exercice et votre assurance RC Pro. Vous recevez un e-mail dès que l'accès aux demandes est ouvert." />
        <div className="pied"><a href="/app/pro" className="btn">Ouvrir mon espace</a></div>
      </>
    );
  }

  if (etape === 1) {
    return (
      <>
        <Barre n={1} />
        <main className="corps">
          <h1 className="q">Quelle est votre activité ?</h1>
          <Liste titre="Secteur d'activité" valeur={secteur?.[1] ?? ""} vide="Choisir" ouverte={ouverte} basculer={() => setOuverte(!ouverte)}>
            {SECTEURS.map(([id, nom]) => <Option key={id} on={form.secteur === id} choisir={() => { set("secteur", id); setOuverte(false); }}>{nom}</Option>)}
          </Liste>
          {Champ("departement_siege", "Département du siège", { placeholder: "76", maxLength: 3, autoCapitalize: "characters" })}
        </main>
        <div className="pied"><button type="button" className="btn" disabled={!form.secteur || !form.departement_siege.trim()} onClick={() => aller(2)}>Continuer</button><p className="s c">Inscription gratuite, sans abonnement.</p></div>
      </>
    );
  }

  if (etape === 2) {
    return (
      <>
        <Barre n={2} />
        <main className="corps">
          <h1 className="q">Comment ça marche pour vous</h1>
          <p className="s">Vous êtes un professionnel du transport de voyageurs, avec une société française et un titre d&apos;exercice valide. Votre compte est vérifié à la main (titre et RC Pro) avant l&apos;accès aux demandes.</p>
          <section className="bloc">
            <span className="t">{sansCommission ? "Aucune commission" : "Commission"}</span>
            {sansCommission
              ? <span className="s">Les frais de service sont payés par le client. Seules les demandes des écoles et des collectivités gardent une commission : 9 % jusqu&apos;à 2 000 € TTC, 7 % jusqu&apos;à 5 000 €, 5 % au-delà.</span>
              : <span className="s">9 % jusqu&apos;à 2 000 € TTC, 7 % jusqu&apos;à 5 000 €, 5 % au-delà. Uniquement sur les missions gagnées, facturée après la prestation.</span>}
          </section>
          <div className="avantages">
            <div><Ic n="ok" />Des demandes filtrées par les zones que vous choisissez</div>
            <div><Ic n="ok" />Vous fixez vos prix librement</div>
            <div><Ic n="ok" />Le client vous règle le transport en direct</div>
          </div>
          <label className="coche"><input type="checkbox" checked={lu} onChange={(e) => setLu(e.target.checked)} /><span>J&apos;ai lu ces informations et je continue mon inscription.</span></label>
        </main>
        <div className="pied"><button type="button" className="btn" disabled={!lu} onClick={() => aller(3)}>Continuer</button></div>
      </>
    );
  }

  return (
    <>
      <Barre n={3} />
      <main className="corps">
        <h1 className="q">Votre société</h1>
        {Champ("raison_sociale", "Dénomination sociale", { autoComplete: "organization" })}
        {Champ("adresse", "Adresse", { autoComplete: "street-address" })}
        <div className="duo large-d">{Champ("code_postal", "Code postal", { inputMode: "numeric", maxLength: 5, autoComplete: "postal-code" })}{Champ("ville", "Ville", { autoComplete: "address-level2" })}</div>
        {Champ("siren", "SIREN ou SIRET", { inputMode: "numeric", placeholder: "9 ou 14 chiffres" })}
        {Champ("licence_transport", secteur?.[2] ?? "N° de titre d'exercice")}
        {Champ("zones", "Départements de prise en charge", { placeholder: "76, 27, 14", autoCapitalize: "characters" })}
        <p className="lab">Vos coordonnées</p>
        <p className="aide">Jamais transmises aux clients avant qu&apos;ils ne retiennent votre offre.</p>
        <div className="duo">{Champ("prenom", "Prénom", { autoComplete: "given-name" })}{Champ("nom", "Nom", { autoComplete: "family-name" })}</div>
        {Champ("telephone", "Téléphone", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
        {connecte
          ? <p className="s">Compte utilisé : <b>{email}</b></p>
          : <>{Champ("email", "E-mail", { type: "email", inputMode: "email", autoCapitalize: "none", autoComplete: "email" })}{Champ("password", "Mot de passe", { type: "password", autoComplete: "new-password", placeholder: "6 caractères minimum" })}</>}
        <label className="coche"><input type="checkbox" checked={cgu} onChange={(e) => setCgu(e.target.checked)} /><span>J&apos;accepte les <a href="/cgu" target="_blank" rel="noreferrer">CGU de DealBus</a>.</span></label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </main>
      <div className="pied"><button type="button" className="btn" disabled={busy} onClick={envoyer}>{busy ? "Envoi…" : "Envoyer mon inscription"}</button></div>
    </>
  );
}
