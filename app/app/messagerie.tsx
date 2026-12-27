"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { detecterContacts, detecterPrix, LIBELLES_INFRACTION, REGLES_MESSAGERIE } from "@/lib/messagerie";

type Message = { id: string; auteur_id: string; contenu: string; lu_le: string | null; created_at: string };

// Conversation entre le client et un transporteur, dans le style de l'appli.
// Mêmes règles que sur le site : avant la réservation, ni coordonnées ni prix dans les messages.
export function MessagerieApp({ demandeId, transporteurId, role, interlocuteur, anonyme }: {
  demandeId: string; transporteurId: string; role: "client" | "transporteur"; interlocuteur: string; anonyme: boolean;
}) {
  const supabase = createClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [charge, setCharge] = useState(false);
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string[] | null>(null);
  const [moi, setMoi] = useState<string | null>(null);
  const bas = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let actif = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!actif) return;
      setMoi(user?.id ?? null);
      const { data } = await supabase.from("messages").select("*").eq("demande_id", demandeId).eq("transporteur_id", transporteurId).order("created_at", { ascending: true });
      if (!actif) return;
      const liste = (data ?? []) as Message[];
      setMessages(liste); setCharge(true);
      if (liste.some((m) => m.auteur_id !== user?.id && !m.lu_le)) {
        fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lu", demande_id: demandeId, transporteur_id: transporteurId }) }).catch(() => {});
      }
    })();
    const canal = supabase.channel(`messages-app-${demandeId}-${transporteurId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `demande_id=eq.${demandeId}` }, (payload) => {
        const m = payload.new as Message & { transporteur_id: string };
        if (m.transporteur_id !== transporteurId) return;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      }).subscribe();
    return () => { actif = false; supabase.removeChannel(canal); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demandeId, transporteurId]);

  useEffect(() => { bas.current?.scrollIntoView({ block: "end" }); }, [messages.length, charge]);

  const contacts = anonyme ? detecterContacts(texte) : [];
  const prix = anonyme && role === "transporteur" ? detecterPrix(texte) : [];

  async function envoyer() {
    const contenu = texte.trim();
    if (!contenu || envoi) return;
    setEnvoi(true); setErreur(null);
    const res = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ demande_id: demandeId, transporteur_id: transporteurId, contenu }) });
    const j = await res.json().catch(() => ({}));
    setEnvoi(false);
    if (!res.ok) { setErreur(j.motifs ?? [j.error ?? "Le message n'a pas pu être envoyé."]); return; }
    setTexte("");
  }

  const quand = (iso: string) => {
    const d = new Date(iso);
    const auj = new Date().toDateString() === d.toDateString();
    return `${auj ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + " "}${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
  };

  return (
    <>
      <main className="corps conv">
        <p className="s c">{interlocuteur}<br />{anonyme ? "Échanges anonymes jusqu'à la réservation." : "Coordonnées échangées : vous pouvez aussi vous appeler."}</p>
        {!charge && <p className="s c">Chargement…</p>}
        {charge && !messages.length && (
          <p className="s c">{role === "client"
            ? "Posez votre question sur l'offre : équipements, horaires, hébergement du conducteur. Le transporteur est prévenu."
            : "Une question sur le trajet, les horaires ou le groupe ? Le client est prévenu. Le prix, lui, passe par votre offre."}</p>
        )}
        {messages.map((m) => {
          const mien = m.auteur_id === moi;
          return <div key={m.id} className={`bulle${mien ? " moi" : ""}`}><p>{m.contenu}</p><small>{quand(m.created_at)}{mien && m.lu_le ? " · lu" : ""}</small></div>;
        })}
        <div ref={bas} />
      </main>
      <div className="pied">
        {(contacts.length > 0 || prix.length > 0) && !erreur && (
          <p className="erreur">{contacts.length > 0 && <>Ce message contient {contacts.map((c) => LIBELLES_INFRACTION[c]).join(", ")} : il sera refusé avant la réservation. </>}{prix.length > 0 && <>Un prix se communique par votre offre, pas dans un message.</>}</p>
        )}
        {erreur && <div className="erreur" role="alert"><b>Message non envoyé.</b> {erreur.join(" ")}</div>}
        <div className="ecrire">
          <textarea rows={1} placeholder="Votre message" aria-label="Votre message" value={texte} onChange={(e) => { setTexte(e.target.value); if (erreur) setErreur(null); }} />
          <button type="button" aria-label="Envoyer" disabled={envoi || !texte.trim()} onClick={envoyer}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-7-6 15-3-6z" /></svg></button>
        </div>
        <details><summary>Règles de la messagerie</summary><ul>{REGLES_MESSAGERIE.map((r) => <li key={r}>{r}</li>)}</ul></details>
      </div>
    </>
  );
}
