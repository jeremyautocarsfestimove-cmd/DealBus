// Contenu des newsletters. Un numéro = une entrée dans NUMEROS.
// Images en JPG dans /public/img/mail : Outlook n'affiche pas le WebP.
import type { Liste } from "@/lib/desinscription";

export const SITE = "https://dealbus.fr";

export type DemandeOuverte = {
  departement: string; passagers: number; motif: string | null;
  type_trajet: string; date_aller: string; date_retour: string | null; offres: number;
};
export type Contexte = { demandes: DemandeOuverte[] };
export type Rendu = { sujet: string; html: string; texte: string };
export type Numero = { id: string; liste: Liste; titre: string; prevu: string; rendu: (c: Contexte, lienStop: string) => Rendu };

// ---------- Mise en page ----------

const POLICE = "font-family:Arial,Helvetica,sans-serif;";
const par = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;">${t}</p>`;
const h1 = (t: string) => `<h1 style="margin:0 0 14px;font-size:30px;line-height:1.15;font-weight:700;">${t}</h1>`;
const h2 = (t: string) => `<h2 style="margin:0 0 10px;font-size:22px;line-height:1.25;font-weight:700;">${t}</h2>`;
const image = (f: string, alt: string) =>
  `<tr><td><img src="${SITE}/img/mail/${f}" alt="${alt}" width="600" style="display:block;width:100%;height:auto;border:0;"></td></tr>`;
const bloc = (html: string, fond = "#FFFFFF", encre = "#12151B") =>
  `<tr><td bgcolor="${fond}" style="background:${fond};color:${encre};padding:28px 26px 14px;${POLICE}">${html}</td></tr>`;
const bouton = (texte: string, lien: string, sombre = false) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px;"><tr>
    <td align="center" bgcolor="${sombre ? "#12151B" : "#FB8400"}" style="border-radius:12px;background:${sombre ? "#12151B" : "#FB8400"};">
      <a href="${lien}" target="_blank" style="display:block;padding:16px 20px;font-size:17px;font-weight:700;color:${sombre ? "#FFFFFF" : "#12151B"};text-decoration:none;${POLICE}">${texte}</a>
    </td></tr></table>`;

function gabarit(o: { apercu: string; mention: string; corps: string; raison: string; lienStop: string }) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DealBus</title></head>
<body style="margin:0;padding:0;background:#E9EAEE;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${o.apercu}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9EAEE;"><tr><td align="center" style="padding:20px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;">
<tr><td style="padding:20px 26px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  <td><a href="${SITE}" target="_blank"><img src="${SITE}/img/mail/logo.png" alt="DealBus" width="139" height="28" style="display:block;border:0;"></a></td>
  <td align="right" style="font-size:14px;color:#4B5260;${POLICE}">${o.mention}</td>
</tr></table></td></tr>
${o.corps}
<tr><td style="padding:18px 26px 24px;background:#F3F4F6;${POLICE}font-size:13px;line-height:1.6;color:#5A6170;">
  ${o.raison}<br><a href="${o.lienStop.replace(/&/g, "&amp;")}" style="color:#5A6170;text-decoration:underline;">Se désinscrire de la newsletter</a> · contact@dealbus.fr
</td></tr>
</table></td></tr></table></body></html>`;
}

// ---------- Demandes ouvertes ----------

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// « 15 et 16 mai », « 3 au 6 mai », « 28 avril au 2 mai », « 20 août »
export function periode(aller: string, retour: string | null): string {
  const [, ma, ja] = aller.slice(0, 10).split("-").map(Number);
  const jour = (j: number) => (j === 1 ? "1er" : String(j));
  if (!retour || retour.slice(0, 10) === aller.slice(0, 10)) return `${jour(ja)} ${MOIS[ma - 1]}`;
  const [, mr, jr] = retour.slice(0, 10).split("-").map(Number);
  if (ma !== mr) return `${jour(ja)} ${MOIS[ma - 1]} au ${jour(jr)} ${MOIS[mr - 1]}`;
  return `${jour(ja)} ${jr === ja + 1 ? "et" : "au"} ${jour(jr)} ${MOIS[ma - 1]}`;
}

// Le motif peut être saisi librement par le client : seuls les intitulés connus sont repris.
function nature(d: DemandeOuverte): string {
  const m = (d.motif ?? "").toLowerCase();
  if (/scolaire/.test(m)) return "Voyage scolaire";
  if (/mariage/.test(m)) return "Mariage";
  if (/journée/.test(m)) return "Sortie à la journée";
  if (/excursion/.test(m)) return "Excursion";
  if (/[ée]v[ée]nement/.test(m)) return "Événement";
  if (/association/.test(m)) return "Association";
  return d.type_trajet === "aller_simple" ? "Aller simple" : "Aller et retour";
}
// Liste complète : lib/departements.ts ne contient que les départements qui ont une page.
const NOMS = new Map("01 Ain,02 Aisne,03 Allier,04 Alpes-de-Haute-Provence,05 Hautes-Alpes,06 Alpes-Maritimes,07 Ardèche,08 Ardennes,09 Ariège,10 Aube,11 Aude,12 Aveyron,13 Bouches-du-Rhône,14 Calvados,15 Cantal,16 Charente,17 Charente-Maritime,18 Cher,19 Corrèze,2A Corse-du-Sud,2B Haute-Corse,21 Côte-d'Or,22 Côtes-d'Armor,23 Creuse,24 Dordogne,25 Doubs,26 Drôme,27 Eure,28 Eure-et-Loir,29 Finistère,30 Gard,31 Haute-Garonne,32 Gers,33 Gironde,34 Hérault,35 Ille-et-Vilaine,36 Indre,37 Indre-et-Loire,38 Isère,39 Jura,40 Landes,41 Loir-et-Cher,42 Loire,43 Haute-Loire,44 Loire-Atlantique,45 Loiret,46 Lot,47 Lot-et-Garonne,48 Lozère,49 Maine-et-Loire,50 Manche,51 Marne,52 Haute-Marne,53 Mayenne,54 Meurthe-et-Moselle,55 Meuse,56 Morbihan,57 Moselle,58 Nièvre,59 Nord,60 Oise,61 Orne,62 Pas-de-Calais,63 Puy-de-Dôme,64 Pyrénées-Atlantiques,65 Hautes-Pyrénées,66 Pyrénées-Orientales,67 Bas-Rhin,68 Haut-Rhin,69 Rhône,70 Haute-Saône,71 Saône-et-Loire,72 Sarthe,73 Savoie,74 Haute-Savoie,75 Paris,76 Seine-Maritime,77 Seine-et-Marne,78 Yvelines,79 Deux-Sèvres,80 Somme,81 Tarn,82 Tarn-et-Garonne,83 Var,84 Vaucluse,85 Vendée,86 Vienne,87 Haute-Vienne,88 Vosges,89 Yonne,90 Territoire de Belfort,91 Essonne,92 Hauts-de-Seine,93 Seine-Saint-Denis,94 Val-de-Marne,95 Val-d'Oise"
  .split(",").map((l) => [l.slice(0, 2), l.slice(3)] as [string, string]));
const nomDepartement = (code: string) => NOMS.get(code) ?? `Département ${code}`;
const nbOffres = (n: number) => (n === 0 ? "Aucune offre" : `${n} offre${n > 1 ? "s" : ""}`);

// ---------- Janvier 2027, clients ----------

const DEMANDE = `${SITE}/demande?src=newsletter`;

function clientsJanvier(_: Contexte, lienStop: string): Rendu {
  const vignette = (f: string, alt: string, texte: string, lien: string) =>
    `<td width="50%" valign="top" style="padding:0 6px 12px;"><a href="${lien}" target="_blank" style="color:#12151B;text-decoration:none;font-size:16px;line-height:1.35;font-weight:700;${POLICE}"><img src="${SITE}/img/mail/${f}" alt="${alt}" width="262" style="display:block;width:100%;height:auto;border:0;border-radius:10px;margin:0 0 8px;">${texte}</a></td>`;
  const prix = (l: string, v: string) =>
    `<td width="50%" style="padding:0 6px;"><div style="background:#FFFFFF;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.4;color:#4B5260;">${l}<div style="font-size:26px;line-height:1.25;font-weight:700;color:#12151B;white-space:nowrap;">${v}</div></div></td>`;
  return {
    sujet: "Même trajet en car : 1\u00a0690\u00a0€ ou 2\u00a0490\u00a0€",
    html: gabarit({
      apercu: "Et une idée de sortie pour le printemps.", mention: "Janvier 2027", lienStop,
      raison: "Vous recevez ce mail car vous avez un compte DealBus ou vous êtes inscrit à la newsletter.",
      corps: `${image("nl-chateau.jpg", "Allée bordée d'arbres devant un château de la Loire")}
${bloc(`${h1("Votre sortie de printemps se réserve maintenant")}${par("Bonjour,")}${par("Un car se demande en général 2 à 6 semaines avant le départ. Pour un samedi de mai ou de juin, prenez de l'avance : ce sont les dates que tout le monde veut.")}${bouton("Demander un devis", DEMANDE)}`)}
${bloc(`${h2("800 € d'écart pour le même trajet")}${par("C'est ce qu'a vu un de nos clients cet automne. Une sortie à la journée, 60 passagers, 271 km à l'aller : 9 offres reçues.")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;"><tr>${prix("La moins chère", "1\u00a0690\u00a0€")}${prix("La plus chère", "2\u00a0490\u00a0€")}</tr></table>${par("Le prix ne dit pas tout. Regardez aussi l'année du véhicule et ce que l'offre comprend, les péages par exemple.")}`, "#FDF4E3")}
${bloc(`${h2("L'idée du mois : les châteaux de la Loire")}${par("Chambord est à environ 180 km de Paris, l'aller et retour tient dans la journée. Hors vacances scolaires, les visites de groupe sont plus tranquilles.")}${par("<strong>Le bon réflexe :</strong> indiquez votre heure de retour dès la demande. La journée du conducteur est encadrée par la loi, un retour tardif peut changer le prix.")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${vignette("nl-mer.jpg", "Falaises et plage", "Plutôt la mer ?", `${SITE}/voyages/journee-mer`)}${vignette("nl-parc.jpg", "Parc d'attractions", "Plutôt un parc ?", `${SITE}/voyages/parcs-attractions`)}</tr></table>`)}
${bloc(`${h2("Vous avez déjà une date ?")}${par("La demande prend 2 minutes. Elle est gratuite et vous n'êtes pas obligé d'accepter une offre.")}${bouton("Décrire mon trajet", DEMANDE, true)}`, "#FB8400")}
${bloc(`${par("Une question sur votre sortie ? Répondez à ce mail, c'est moi qui vous lis.")}${par("<strong>Jeremy, de DealBus</strong>")}`)}`,
    }),
    texte: `Votre sortie de printemps se réserve maintenant

Bonjour,

Un car se demande en général 2 à 6 semaines avant le départ. Pour un samedi de mai ou de juin, prenez de l'avance : ce sont les dates que tout le monde veut.

Demander un devis : ${DEMANDE}

800 € d'écart pour le même trajet
C'est ce qu'a vu un de nos clients cet automne. Une sortie à la journée, 60 passagers, 271 km à l'aller : 9 offres reçues, de 1\u00a0690\u00a0€ à 2\u00a0490\u00a0€. Regardez aussi l'année du véhicule et ce que l'offre comprend, les péages par exemple.

L'idée du mois : les châteaux de la Loire
Chambord est à environ 180 km de Paris, l'aller et retour tient dans la journée. Indiquez votre heure de retour dès la demande : la journée du conducteur est encadrée par la loi, un retour tardif peut changer le prix.

Une question sur votre sortie ? Répondez à ce mail, c'est moi qui vous lis.
Jeremy, de DealBus

Se désinscrire de la newsletter : ${lienStop}`,
  };
}

// ---------- Janvier 2027, transporteurs ----------

function transporteursJanvier({ demandes }: Contexte, lienStop: string): Rendu {
  const n = demandes.length;
  const sans = demandes.filter((d) => d.offres === 0).length;
  const choix = [...demandes].sort((a, b) => a.offres - b.offres || a.date_aller.localeCompare(b.date_aller)).slice(0, 5);
  const titre = `${n} demande${n > 1 ? "s" : ""} attend${n > 1 ? "ent" : ""} votre prix`;
  const sujet = sans ? `${n} demandes ouvertes, dont ${sans === 1 ? "une" : sans} sans aucune offre` : titre;
  const intro = "Voici celles qui ont reçu le moins d'offres pour l'instant.";
  const zones = "Votre espace affiche les demandes au départ de vos départements. Vous pouvez en ajouter dans «\u00a0Mon entreprise\u00a0».";
  const ligne = (d: DemandeOuverte) => `<tr>
    <td valign="top" style="padding:13px 0;border-top:1px solid #E3E4E8;font-size:16px;line-height:1.4;"><strong>${nomDepartement(d.departement)}, ${d.passagers} passagers</strong><br><span style="font-size:14px;color:#4B5260;">${nature(d)}, ${periode(d.date_aller, d.date_retour)}</span></td>
    <td valign="top" align="right" style="padding:13px 0 13px 12px;border-top:1px solid #E3E4E8;font-size:14px;line-height:1.6;white-space:nowrap;">${d.offres === 0 ? `<span style="background:#FB8400;font-weight:700;padding:4px 9px;border-radius:7px;">Aucune offre</span>` : nbOffres(d.offres)}</td></tr>`;
  return {
    sujet,
    html: gabarit({
      apercu: `${choix.slice(0, 3).map((d) => nomDepartement(d.departement)).join(", ")}…`, mention: "Espace pro, janvier 2027", lienStop,
      raison: "Vous recevez ce mail car votre entreprise est inscrite sur DealBus.",
      corps: `${image("nl-depot.jpg", "Autocars alignés au dépôt, de nuit")}
${bloc(`${h1(titre)}${par(intro)}`, "#12151B", "#FFFFFF")}
${bloc(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${choix.map(ligne).join("")}</table>${bouton("Voir mes demandes", `${SITE}/pro`)}<p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#4B5260;">${zones}</p>`)}
${image("nl-retour.jpg", "Autocar seul sur la route au coucher du soleil")}
${bloc(`${h2("Vous rentrez à vide ? Mettez le trajet en vente")}${par("Vous indiquez le départ, l'arrivée, la date et votre prix. Un groupe peut réserver directement, sans devis à refaire.")}${par("La commission est la même que pour un transport classique.")}${bouton("Publier un retour à vide", `${SITE}/pro/retours`, true)}`, "#FDF4E3")}
${bloc(`${h2("Plus de car disponible ce jour-là ?")}${par(`Publiez la mission dans la <a href="${SITE}/pro/bourse" style="color:#12151B;">bourse entre confrères</a>. Un autre transporteur la reprend, et c'est lui qui paie la commission. Il n'y a pas d'abonnement.`)}`)}
${bloc(`${h2("Une question pour vous")}${par("Qu'est-ce qui vous empêche de répondre à une demande : le prix, la zone, un détail qui manque ? Répondez à ce mail en une ligne, je lis tout.")}${par("<strong>Jeremy, de DealBus</strong>")}`, "#FB8400")}`,
    }),
    texte: `${titre}

${intro}

${choix.map((d) => `${nomDepartement(d.departement)}, ${d.passagers} passagers. ${nature(d)}, ${periode(d.date_aller, d.date_retour)}. ${nbOffres(d.offres)}.`).join("\n")}

Voir mes demandes : ${SITE}/pro
${zones}

Vous rentrez à vide ? Mettez le trajet en vente
Vous indiquez le départ, l'arrivée, la date et votre prix. Un groupe peut réserver directement. La commission est la même que pour un transport classique.
${SITE}/pro/retours

Plus de car disponible ce jour-là ?
Publiez la mission dans la bourse entre confrères. Un autre transporteur la reprend, et c'est lui qui paie la commission. Il n'y a pas d'abonnement.
${SITE}/pro/bourse

Qu'est-ce qui vous empêche de répondre à une demande ? Répondez à ce mail en une ligne, je lis tout.
Jeremy, de DealBus

Se désinscrire de la newsletter : ${lienStop}`,
  };
}

export const NUMEROS: Numero[] = [
  { id: "2027-01-clients", liste: "clients", titre: "Janvier 2027, clients", prevu: "2027-01-12", rendu: clientsJanvier },
  { id: "2027-01-transporteurs", liste: "transporteurs", titre: "Janvier 2027, transporteurs", prevu: "2027-01-14", rendu: transporteursJanvier },
];
