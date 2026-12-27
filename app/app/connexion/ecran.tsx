"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CLE_MODE_APP } from "@/components/AppNav";
import { LogoDealbus } from "../logo";
import { EVT_OUVERTURE } from "../ouverture";
import { Ic } from "../ok";

type Vue = "bienvenue" | "connexion" | "inscription" | "oubli" | "oubli-ok";

// Écran 1 de l'appli : bienvenue avec la carte de France, connexion, création de compte, mot de passe oublié.
// La carte est dessinée côté serveur et reçue toute prête.
export function EcranConnexion({ next, vueInitiale, couverture, suite, carte }: { next: string; vueInitiale: Vue; couverture: string; suite: string; carte: React.ReactNode }) {
  const supabase = createClient();
  const [vue, setVue] = useState<Vue>(vueInitiale);
  const [pro, setPro] = useState(false);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Le contenu monte en place à la fin de l'animation d'ouverture (ouverture.tsx), à chaque fois qu'elle se joue
  const [ouverture, setOuverture] = useState(0);
  useEffect(() => {
    const suivre = () => setOuverture((x) => x + 1);
    // L'animation a pu démarrer avant que cet écran écoute : on se cale sur elle, sinon la carte s'anime cachée derrière
    if (document.documentElement.classList.contains("app-ouvre")) suivre();
    window.addEventListener(EVT_OUVERTURE, suivre);
    return () => window.removeEventListener(EVT_OUVERTURE, suivre);
  }, []);

  // Arriver ici, c'est être dans l'appli : le mode appli est posé sur l'appareil
  useLayoutEffect(() => {
    try { localStorage.setItem(CLE_MODE_APP, "1"); } catch { /* stockage indisponible */ }
    window.dispatchEvent(new Event("dealbus-mode-app"));
  }, []);

  // ----- Connexion par Face ID (appli installée uniquement) -----
  // Les identifiants restent dans le trousseau du téléphone, protégés par Face ID : rien n'est gardé sur nos serveurs.
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const COFFRE = "fr.dealbus.app";
  const bio = () => (typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.() ? (window as any).Capacitor?.Plugins?.NativeBiometric : null);
  const [bioNom, setBioNom] = useState("");        // « Face ID », « Touch ID »… vide si indisponible
  const [bioCoche, setBioCoche] = useState(false); // case cochée sur l'écran de connexion
  const [bioPret, setBioPret] = useState(false);   // des identifiants sont déjà enregistrés
  const bioTente = useRef(false);
  useEffect(() => {
    const b = bio(); if (!b) return;
    b.isAvailable({ useFallback: false }).then((r: any) => {
      if (!r?.isAvailable) return;
      setBioNom(r.biometryType === 2 ? "Face ID" : r.biometryType === 1 ? "Touch ID" : "la biométrie");
      let deja = false; try { deja = localStorage.getItem("dealbus_bio") === "1"; } catch { /* stockage indisponible */ }
      setBioCoche(deja); setBioPret(deja);
    }).catch(() => {});
  }, []);
  async function oublierBio() {
    try { localStorage.removeItem("dealbus_bio"); } catch { /* stockage indisponible */ }
    try { await bio()?.deleteCredentials({ server: COFFRE }); } catch { /* rien à effacer */ }
    setBioPret(false);
  }
  async function connecterBio() {
    const b = bio(); if (!b || busy) return;
    setErreur(null);
    let id: any;
    try { id = await b.getSecureCredentials({ server: COFFRE, reason: "Se connecter à DealBus", title: "DealBus" }); }
    catch (e: any) {
      const code = String(e?.code ?? "");
      if (code === "16" || code === "15" || code === "11") return; // annulé : la personne peut saisir son mot de passe
      await oublierBio(); setBioCoche(false);
      setErreur(`${bioNom} n'a pas pu retrouver vos identifiants. Connectez-vous avec votre mot de passe, puis recochez la case.`);
      return;
    }
    setBusy(true);
    try {
      try { await supabase.auth.signOut(); } catch { /* sans importance */ }
      const { data, error } = await supabase.auth.signInWithPassword({ email: id.username, password: id.password });
      if (error) {
        if (error.message.includes("Invalid")) { await oublierBio(); setEmail(id.username); setErreur("Votre mot de passe a changé. Saisissez le nouveau pour réactiver " + bioNom + "."); }
        else setErreur(error.message);
        return;
      }
      await entrer(data.user.id, data.user.email);
    } catch (e) {
      setErreur(`Connexion impossible : ${(e as Error).message || "erreur réseau"}. Réessayez.`);
    } finally { setBusy(false); }
  }
  // Dès l'arrivée sur l'écran de connexion, Face ID se lance tout seul si la personne l'a activé
  useEffect(() => {
    if (vue !== "connexion" || !bioPret || bioTente.current) return;
    bioTente.current = true;
    const t = setTimeout(connecterBio, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue, bioPret]);
  /* eslint-enable @typescript-eslint/no-explicit-any */

  const aller = (v: Vue) => { setErreur(null); setOuverture(0); setVue(v); window.scrollTo(0, 0); };

  // Après connexion : on mémorise le nom et le rôle pour le menu, puis on part vers le bon espace
  async function entrer(userId: string, mail: string | undefined) {
    const { data: p } = await supabase.from("profiles").select("nom, role").eq("id", userId).maybeSingle();
    const role = p?.role ?? "client";
    try { localStorage.setItem("dealbus_nav", JSON.stringify({ n: p?.nom?.trim() || mail?.split("@")[0] || "Mon compte", r: role })); } catch { /* stockage indisponible */ }
    const cible = role === "admin" ? "/app/admin" : next && !next.startsWith("/admin") ? next : role === "transporteur" ? "/app/pro" : "/app";
    window.location.assign(cible);
  }

  async function connecter() {
    setErreur(null);
    if (!email.trim() || mdp.length < 6) { setErreur("Indiquez votre e-mail et votre mot de passe (6 caractères au moins)."); return; }
    setBusy(true);
    try {
      // Une session résiduelle abîmée peut bloquer la connexion : on repart de zéro
      try { await supabase.auth.signOut(); } catch { /* sans importance */ }
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: mdp });
      if (error) { setErreur(error.message.includes("Invalid") ? "E-mail ou mot de passe incorrect." : error.message); return; }
      if (bioNom) {
        if (bioCoche) {
          try {
            try { await bio()?.deleteCredentials({ server: COFFRE }); } catch { /* rien à remplacer */ }
            await bio()?.setCredentials({ username: email.trim(), password: mdp, server: COFFRE, accessControl: 2 });
            try { localStorage.setItem("dealbus_bio", "1"); } catch { /* stockage indisponible */ }
          } catch { /* enregistrement refusé : la connexion se poursuit normalement */ }
        } else await oublierBio();
      }
      await entrer(data.user.id, data.user.email);
    } catch (e) {
      setErreur(`Connexion impossible : ${(e as Error).message || "erreur réseau"}. Réessayez.`);
    } finally { setBusy(false); }
  }

  async function inscrire() {
    setErreur(null);
    if (!email.trim() || mdp.length < 6) { setErreur("Indiquez votre e-mail et un mot de passe de 6 caractères au moins."); return; }
    setBusy(true);
    try {
      try { await supabase.auth.signOut(); } catch { /* sans importance */ }
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: mdp });
      if (error) {
        if (error.message.toLowerCase().includes("already registered")) { setVue("connexion"); setErreur("Un compte existe déjà avec cet e-mail. Connectez-vous."); }
        else setErreur(error.message);
        return;
      }
      if (!data.session) { setErreur("Ouvrez le lien de confirmation reçu par e-mail, puis connectez-vous."); return; }
      // Le profil n'est créé que s'il n'existe pas : un rôle déjà attribué n'est jamais écrasé
      await supabase.from("profiles").upsert(
        { id: data.session.user.id, role: "client", email: data.session.user.email, ...(nom.trim() && { nom: nom.trim() }) },
        { onConflict: "id", ignoreDuplicates: true },
      );
      await entrer(data.session.user.id, data.session.user.email);
    } catch (e) {
      setErreur(`Création impossible : ${(e as Error).message || "erreur réseau"}. Réessayez.`);
    } finally { setBusy(false); }
  }

  async function envoyerLien() {
    setErreur(null);
    const cible = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cible)) { setErreur("Adresse e-mail invalide."); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cible, { redirectTo: `${window.location.origin}/nouveau-mot-de-passe` });
      if (error) { setErreur(error.status === 429 ? "Trop de demandes en peu de temps. Patientez une minute." : error.message); return; }
      // Même message que le compte existe ou non
      setVue("oubli-ok");
    } catch (e) {
      setErreur(`Envoi impossible : ${(e as Error).message || "erreur réseau"}. Réessayez.`);
    } finally { setBusy(false); }
  }

  const Barre = ({ titre, retour }: { titre: string; retour: Vue }) => (
    <div className="barre">
      <button type="button" className="rb" aria-label="Retour" onClick={() => aller(retour)}><Ic n="gauche" /></button>
      <b>{titre}</b><span className="dr" />
    </div>
  );
  const Role = () => (
    <div className="role" role="tablist" aria-label="Type de compte">
      <button type="button" role="tab" aria-selected={!pro} className={pro ? "" : "on"} onClick={() => setPro(false)}>Je cherche un autocar</button>
      <button type="button" role="tab" aria-selected={pro} className={pro ? "on" : ""} onClick={() => setPro(true)}>Je suis transporteur</button>
    </div>
  );
  const champEmail = (
    <label className="champ"><small>E-mail</small>
      <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="vous@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)} />
    </label>
  );
  const champMdp = (auto: string, action: () => void) => (
    <label className="champ avec-oeil"><small>Mot de passe</small>
      <input type={voir ? "text" : "password"} autoComplete={auto} placeholder="6 caractères minimum" value={mdp}
        onChange={(e) => setMdp(e.target.value)} onKeyDown={(e) => e.key === "Enter" && action()} />
      <button type="button" className="oeil" aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={voir} onClick={(e) => { e.preventDefault(); setVoir(!voir); }}><Ic n="oeil" /></button>
    </label>
  );

  if (vue === "bienvenue") {
    return (
      <div key={ouverture} className={ouverture ? "ecran1 accueil1 anime" : "ecran1 accueil1"}>
        <div className="o-haut"><LogoDealbus className="o-lg" /></div>
        <div className="o-carte">
          {carte}
          {couverture && <p className="o-couv"><b>{couverture}</b> {suite}</p>}
        </div>
        <div className="o-bas">
          <h1 className="o-gt">L&apos;autocar de votre groupe, <em>au juste prix.</em></h1>
          <p className="o-st">Une demande, plusieurs offres de transporteurs vérifiés.</p>
          <button type="button" className="o-b1" onClick={() => aller("inscription")}>Créer un compte</button>
          <button type="button" className="o-b2" onClick={() => aller("connexion")}>Se connecter</button>
          <p className="o-pro">Vous êtes transporteur ? <Link href="/app/transporteurs"><b>Espace pro</b></Link></p>
        </div>
      </div>
    );
  }

  if (vue === "connexion") {
    return (
      <div className="ecran1">
        <Barre titre="Connexion" retour="bienvenue" />
        <main className="corps">
          <h1 className="q">Content de vous revoir.</h1>
          {champEmail}
          {champMdp("current-password", connecter)}
          <button type="button" className="oubli" onClick={() => aller("oubli")}>Mot de passe oublié ?</button>
          {bioNom && (
            <button type="button" className="bio-case" role="checkbox" aria-checked={bioCoche} onClick={() => setBioCoche(!bioCoche)}>
              <span className={bioCoche ? "coche on" : "coche"} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
              <span><b>Se connecter avec {bioNom}</b><small>Les prochaines fois, plus besoin du mot de passe.</small></span>
            </button>
          )}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </main>
        <div className="bas">
          {bioPret && <button type="button" className="btn clair" disabled={busy} onClick={connecterBio}>Se connecter avec {bioNom}</button>}
          <button type="button" className="btn" disabled={busy} onClick={connecter}>{busy ? "Connexion…" : "Se connecter"}</button>
          <p className="lienbas">Pas encore de compte ? <button type="button" onClick={() => aller("inscription")}><b>Créer un compte</b></button></p>
        </div>
      </div>
    );
  }

  if (vue === "inscription") {
    return (
      <div className="ecran1">
        <Barre titre="Créer un compte" retour="bienvenue" />
        <main className="corps">
          <h1 className="q">Bienvenue sur DealBus.</h1>
          <Role />
          {pro ? (
            <>
              <p className="s">L&apos;inscription d&apos;un transporteur demande votre SIRET, votre licence et votre assurance. Elle se fait en 3 étapes, gratuitement.</p>
              <div className="avantages">
                <div><Ic n="liste" />Les demandes de groupes de votre secteur</div>
                <div><Ic n="retour" />Vos retours à vide vendus au lieu de rouler à vide</div>
                <div><Ic n="bouclier" />Compte contrôlé avant la première offre</div>
              </div>
            </>
          ) : (
            <>
              <label className="champ"><small>Prénom et nom</small>
                <input autoComplete="name" placeholder="Camille Durand" value={nom} onChange={(e) => setNom(e.target.value)} />
              </label>
              {champEmail}
              {champMdp("new-password", inscrire)}
              <div className="avantages">
                <div><Ic n="liste" />Une demande, plusieurs offres à comparer</div>
                <div><Ic n="bouclier" />Transporteurs vérifiés, identité masquée jusqu&apos;à votre choix</div>
                <div><Ic n="prix" />Autocars à prix réduit quand ils rentrent à vide</div>
              </div>
            </>
          )}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </main>
        <div className="bas">
          {pro
            ? <Link className="btn" href="/app/pro/inscription">Commencer l&apos;inscription</Link>
            : <button type="button" className="btn" disabled={busy} onClick={inscrire}>{busy ? "Création…" : "Créer mon compte"}</button>}
          {!pro && <p className="cgu">En créant un compte, vous acceptez les <Link href="/app/cgu">CGU de DealBus</Link>.</p>}
          <p className="lienbas">Déjà inscrit ? <button type="button" onClick={() => aller("connexion")}><b>Se connecter</b></button></p>
        </div>
      </div>
    );
  }

  if (vue === "oubli") {
    return (
      <div className="ecran1">
        <Barre titre="Mot de passe oublié" retour="connexion" />
        <main className="corps">
          <h1 className="q">On vous envoie un lien.</h1>
          <p className="s">Indiquez l&apos;e-mail de votre compte. Vous recevez un lien pour choisir un nouveau mot de passe.</p>
          {champEmail}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </main>
        <div className="bas"><button type="button" className="btn" disabled={busy} onClick={envoyerLien}>{busy ? "Envoi…" : "Recevoir le lien"}</button></div>
      </div>
    );
  }

  return (
    <div className="ecran1">
      <main className="corps fin">
        <div className="rond"><Ic n="ok" /></div>
        <h1 className="q">E-mail envoyé</h1>
        <p className="s">Ouvrez le lien reçu à {email.trim()} pour choisir un nouveau mot de passe. Pensez à regarder vos courriers indésirables.</p>
      </main>
      <div className="bas"><button type="button" className="btn" onClick={() => aller("connexion")}>Revenir à la connexion</button></div>
    </div>
  );
}
