// Contenu de l'email de prospection clients, partagé entre le back-office
// (/admin/prospection-clients) et l'envoi automatique (lib/campagnes.ts).
// Le message s'adapte au destinataire, déduit de son nom dans la liste :
// « Mairie - Commune », « Établissement · Commune », ou autre groupe.
// Images en JPG et PNG dans /public/img/mail : Outlook n'affiche pas le WebP.

export type ProspectClient = { email: string; lien?: string | null; nom?: string | null; departement?: string | null; cible?: string | null };

type Cible = "mairie" | "ecole" | "groupe";

// Choix proposé dans l'admin pour les vagues et l'envoi automatique.
export type CibleEnvoi = "toutes" | "ecole" | "mairie";
export const estCibleEnvoi = (v: unknown): v is CibleEnvoi => v === "toutes" || v === "ecole" || v === "mairie";

const SITE = "https://dealbus.fr";

// La base calcule la même chose dans la colonne « cible » (migration 0032).
function cible(p: ProspectClient): Cible {
  if (p.cible === "mairie" || p.cible === "ecole" || p.cible === "groupe") return p.cible;
  const nom = p.nom ?? "";
  if (/^mairie/i.test(nom)) return "mairie";
  if (nom.includes(" · ") || /[ée]cole|coll[èe]ge|lyc[ée]e|scolaire/i.test(nom)) return "ecole";
  return "groupe";
}

// « Mairie - Marseille - 1er et 7e arrondissements » donne « Marseille ».
function commune(p: ProspectClient): string | null {
  if (cible(p) !== "mairie") return null;
  return p.nom?.split(" - ")[1]?.trim() || null;
}

const CONTENU: Record<Cible, { sujet: string; intro: string; image: string; alt: string; lien: string }> = {
  mairie: {
    sujet: "Un car pour votre prochaine sortie ?",
    intro: "Le voyage des aînés, la sortie du centre de loisirs… Dès qu'il faut un car, il faut aussi courir après les devis. Avec DealBus, vous faites une seule demande et ce sont les autocaristes qui vous répondent.",
    image: "mairie.jpg", alt: "Un groupe prêt à partir sur la place du village",
    lien: `${SITE}/demande?organisme=collectivite&src=mail-mairie`,
  },
  ecole: {
    sujet: "Sortie scolaire : combien coûte le car ?",
    intro: "La destination est trouvée, la classe est partante. Reste le car, et les devis à demander un par un. Avec DealBus, vous faites une seule demande et ce sont les autocaristes qui vous répondent.",
    image: "ecole.jpg", alt: "Une classe en gilets jaunes prête à partir en sortie",
    lien: `${SITE}/demande?organisme=ecole&src=mail-ecole`,
  },
  groupe: {
    sujet: "Votre prochaine sortie : combien coûte le car ?",
    intro: "Vous avez la destination et le groupe. Reste le car, et les devis à demander un par un. Avec DealBus, vous faites une seule demande et ce sont les autocaristes qui vous répondent.",
    image: "mairie.jpg", alt: "Un groupe prêt à partir en sortie",
    lien: `${SITE}/demande?src=mail-groupe`,
  },
};

const TITRE = "Vous choisissez la destination. Les autocaristes vous envoient leur prix.";
const ETAPES: [string, string][] = [
  ["Décrivez votre trajet", "Départ, destination, date, nombre de passagers. Comptez 2 minutes, avec une fourchette de prix affichée avant l'envoi."],
  ["Recevez des prix fermes", "Les autocaristes intéressés vous envoient leur offre. Leur licence de transport et leur assurance ont été vérifiées."],
  ["Gardez celle qui vous va", "Ou aucune. La demande est gratuite et ne vous engage pas à accepter une offre."],
];
const RASSURE = "Pas de démarchage : vos coordonnées restent masquées tant que vous n'avez pas choisi. Le transport se règle ensuite directement avec l'autocariste.";
const BOUTON = "Voir le prix de mon trajet";
const QUESTION = "Un trajet compliqué, une question ? Répondez à ce mail, c'est moi qui vous lis.";

// Les mairies et les CCAS connaissent les associations du coin : on leur propose de faire suivre.
const ASSO_TITRE = "Vous connaissez une association qui prépare une sortie ?";
const ASSO_TEXTE = "Transférez-lui ce mail. Elle fera sa demande elle-même, avec le bouton ci-dessous.";
const ASSO_BOUTON = "Je suis une association";
const ASSO_LIEN = `${SITE}/demande?organisme=association&src=mail-asso`;
const relaieAssociations = (p: ProspectClient) => cible(p) === "mairie" || /ccas|action sociale/i.test(p.nom ?? "");

// Même page que le premier mail, mais comptée à part.
const lienRelance = (p: ProspectClient) => CONTENU[cible(p)].lien.replace("src=mail-", "src=relance-");

// Libellés de la colonne « origine » des demandes, pour l'admin.
export const ORIGINES: Record<string, string> = {
  "mail-mairie": "Mail mairies", "mail-asso": "Mail transféré à une association",
  "mail-ecole": "Mail écoles", "mail-groupe": "Mail groupes",
  "relance-mairie": "Relance mairies", "relance-ecole": "Relance écoles", "relance-groupe": "Relance groupes",
  "newsletter": "Newsletter",
};

// ---------- Mise en page commune ----------

const par = (t: string) => `<p style="margin:0 0 18px;font-size:16px;line-height:1.6;color:#3A4150;">${t}</p>`;

const bouton = (lien: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 24px;"><tr>
    <td align="center" style="border-radius:12px;background:#E8A63D;">
      <a href="${lien.replace("&", "&amp;")}" target="_blank" style="display:block;padding:17px 20px;font-size:17px;font-weight:700;color:#12151B;text-decoration:none;font-family:Arial,Helvetica,sans-serif;">${BOUTON} &rarr;</a>
    </td></tr></table>`;

function piedTexte(p: ProspectClient) {
  return `Jeremy, de DealBus
contact@dealbus.fr · ${SITE}

Pas de sortie en vue ? Recevez nos idées une fois par mois : ${SITE}/newsletter

${p.lien ? `Pour ne plus recevoir nos messages : ${p.lien}` : "Pour ne plus recevoir nos messages : répondez « STOP » et votre adresse sera retirée."}`;
}

function gabarit(p: ProspectClient, o: { apercu: string; titre: string; image?: string; alt?: string; corps: string }) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DealBus</title></head>
<body style="margin:0;padding:0;background:#F1F1F4;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${o.apercu}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F1F4;"><tr><td align="center" style="padding:20px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:18px;overflow:hidden;">
<tr><td style="padding:20px 26px;">
  <a href="${SITE}" target="_blank"><img src="${SITE}/img/mail/logo.png" alt="DealBus" width="139" height="28" style="display:block;border:0;font-family:Arial,sans-serif;font-size:20px;font-weight:700;color:#12151B;"></a>
</td></tr>
${o.image ? `<tr><td><img src="${SITE}/img/mail/${o.image}" alt="${o.alt ?? ""}" width="600" style="display:block;width:100%;height:auto;border:0;"></td></tr>` : ""}
<tr><td style="background:#12151B;padding:28px 26px;">
  <h1 style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;font-weight:700;color:#FFFFFF;">${o.titre}</h1>
</td></tr>
<tr><td style="padding:28px 26px 12px;font-family:Arial,Helvetica,sans-serif;">
${o.corps}
</td></tr>
<tr><td style="padding:18px 26px 22px;background:#F6F6F9;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6B7280;">
  Pas de sortie en vue ? <a href="${SITE}/newsletter" style="color:#6B7280;text-decoration:underline;">Recevez nos idées une fois par mois</a><br>
  DealBus, la mise en relation avec les autocaristes · <a href="${SITE}" style="color:#6B7280;">dealbus.fr</a> · contact@dealbus.fr<br>
  ${p.lien ? `Vous ne souhaitez plus recevoir nos messages ? <a href="${p.lien}" style="color:#6B7280;text-decoration:underline;">Se désinscrire</a>` : "Pour ne plus recevoir nos messages, répondez « STOP » et votre adresse sera retirée."}
</td></tr>
</table></td></tr></table></body></html>`;
}

// ---------- Premier message ----------

export function sujetProspectionClient(p: ProspectClient): string {
  const ville = commune(p);
  const { sujet } = CONTENU[cible(p)];
  return ville ? `${ville} : un car pour votre prochaine sortie ?` : sujet;
}

export function texteProspectionClient(p: ProspectClient): string {
  const c = CONTENU[cible(p)];
  return `Bonjour,

${TITRE}

${c.intro}

${ETAPES.map(([t, d], i) => `${i + 1}. ${t}\n${d}`).join("\n\n")}

${BOUTON} : ${c.lien}

${RASSURE}
${relaieAssociations(p) ? `\n${ASSO_TITRE}\n${ASSO_TEXTE}\n${ASSO_BOUTON} : ${ASSO_LIEN}\n` : ""}
${QUESTION}

${piedTexte(p)}`;
}

export function htmlProspectionClient(p: ProspectClient): string {
  const c = CONTENU[cible(p)];
  const etapes = ETAPES.map(([t, d], i) => `<tr>
    <td width="40" valign="top" style="padding:0 14px 20px 0;"><div style="width:36px;height:36px;line-height:36px;border-radius:18px;background:#FDF0D8;color:#A85D00;font-size:17px;font-weight:700;text-align:center;">${i + 1}</div></td>
    <td valign="top" style="padding:0 0 20px;"><div style="font-size:17px;font-weight:700;color:#12151B;margin:0 0 4px;">${t}</div><div style="font-size:15px;line-height:1.55;color:#5A6170;">${d}</div></td>
  </tr>`).join("");
  return gabarit(p, {
    apercu: "Une demande, 2 minutes, et les autocaristes vous envoient leur prix.",
    titre: `Vous choisissez la destination. <span style="color:#E8A63D;">Les autocaristes vous envoient leur prix.</span>`,
    image: c.image, alt: c.alt,
    corps: `${par("Bonjour,")}
${par(c.intro)}
${bouton(c.lien)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${etapes}</table>
${par(RASSURE)}
${relaieAssociations(p) ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 24px;"><tr>
  <td style="background:#FDF4E3;border-radius:14px;padding:20px;">
    <div style="font-size:17px;line-height:1.35;font-weight:700;color:#12151B;margin:0 0 6px;">${ASSO_TITRE}</div>
    <div style="font-size:15px;line-height:1.55;color:#3A4150;margin:0 0 16px;">${ASSO_TEXTE}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="border-radius:12px;background:#12151B;">
      <a href="${ASSO_LIEN.replace("&", "&amp;")}" target="_blank" style="display:block;padding:14px 16px;font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;font-family:Arial,Helvetica,sans-serif;">${ASSO_BOUTON} &rarr;</a>
    </td></tr></table>
  </td></tr></table>` : ""}
${par(QUESTION)}
${par("<strong>Jeremy, de DealBus</strong>")}`,
  });
}

// ---------- Relance (court) ----------

const RELANCE = "Je vous ai écrit il y a quelque temps au sujet de DealBus. Si une sortie en car se prépare chez vous, c'est le bon moment pour connaître son prix : une demande de 2 minutes, et les autocaristes vous envoient leurs offres.";
const RELANCE_SUITE = "C'est gratuit, et vous restez libre de ne donner suite à aucune offre.";

export function sujetRelanceClient(p: ProspectClient): string {
  const ville = commune(p);
  return ville ? `${ville} : votre sortie en car est-elle déjà calée ?` : "Votre sortie en car est-elle déjà calée ?";
}

export function texteRelanceClient(p: ProspectClient): string {
  return `Bonjour,

${RELANCE}

${BOUTON} : ${lienRelance(p)}

${RELANCE_SUITE}

${QUESTION}

${piedTexte(p)}`;
}

export function htmlRelanceClient(p: ProspectClient): string {
  return gabarit(p, {
    apercu: "Deux minutes pour connaître le prix de votre car.",
    titre: `Une sortie en vue ? <span style="color:#E8A63D;">Votre prix en une demande.</span>`,
    corps: `${par("Bonjour,")}
${par(RELANCE)}
${bouton(lienRelance(p))}
${par(RELANCE_SUITE)}
${par(QUESTION)}
${par("<strong>Jeremy, de DealBus</strong>")}`,
  });
}
