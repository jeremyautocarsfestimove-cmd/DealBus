// Gabarit HTML des emails DealBus — table-based et styles inline
// (les clients mail ignorent les feuilles de style modernes).
// Chaque email fournit : titre, paragraphes, encadré optionnel, bouton optionnel.

type Highlight = { label: string; value: string; detail?: string };
type Cta = { label: string; url: string };

// Fiche App Store de l'appli (même adresse que lib/appli.ts, recopiée ici pour garder ce gabarit sans dépendance).
const APP_STORE_URL = "https://apps.apple.com/fr/app/dealbus/id6852735714";

export function emailHtml(opts: {
  titre: string;
  paragraphes: string[];        // HTML simple autorisé (<strong>, <br/>)
  highlight?: Highlight;
  cta?: Cta;
  note?: string;                // petite ligne grise sous le contenu
}): string {
  const { titre, paragraphes, highlight, cta, note } = opts;

  const POLICE = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

  const blocParagraphes = paragraphes
    .map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#3A3A3A;">${p}</p>`)
    .join("");

  // L'information clé : grand chiffre sur fond orange clair
  const blocHighlight = highlight
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 22px;">
        <tr><td style="background:#FFF1E2;border-radius:14px;padding:18px 20px;">
          <div style="font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#B85600;margin-bottom:6px;">${highlight.label}</div>
          <div style="font-size:30px;line-height:1.15;font-weight:800;color:#111111;">${highlight.value}</div>
          ${highlight.detail ? `<div style="font-size:14px;line-height:1.5;color:#6B6B6B;margin-top:6px;">${highlight.detail}</div>` : ""}
        </td></tr>
      </table>`
    : "";

  // L'action : un grand bouton orange sur toute la largeur, puis le lien en clair
  const blocCta = cta
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px;">
        <tr><td align="center" bgcolor="#E8750A" style="border-radius:14px;background:#E8750A;">
          <a href="${cta.url}" target="_blank"
             style="display:block;padding:17px 20px;font-size:17px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:14px;">
            ${cta.label}&nbsp;&rarr;
          </a>
        </td></tr>
      </table>
      <p style="margin:0 0 4px;font-size:12.5px;line-height:1.5;color:#9A9A9A;text-align:center;">Le bouton ne s'ouvre pas ? <a href="${cta.url}" target="_blank" style="color:#B85600;">Ouvrir le lien</a></p>`
    : "";

  const blocNote = note
    ? `<p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #EFEFEF;font-size:13px;line-height:1.6;color:#8A8A8A;">${note}</p>`
    : "";

  return `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:#F2F2F3;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F2F3;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0"
             style="max-width:560px;width:100%;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E6E6E6;font-family:${POLICE};">
        <!-- Filet orange puis logo -->
        <tr><td style="height:5px;line-height:5px;font-size:0;background:#FF8A00;">&nbsp;</td></tr>
        <tr><td style="padding:22px 28px 0;">
          <a href="https://dealbus.fr" target="_blank"><img src="https://dealbus.fr/img/mail/logo.png" alt="DealBus" width="139" height="28" style="display:block;border:0;font-family:${POLICE};font-size:22px;font-weight:800;color:#111111;"></a>
        </td></tr>
        <!-- Corps -->
        <tr><td style="padding:24px 28px 28px;font-family:${POLICE};">
          <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:800;color:#111111;">${titre}</h1>
          ${blocParagraphes}
          ${blocHighlight}
          ${blocCta}
          ${blocNote}
        </td></tr>
        <!-- Pied -->
        <tr><td style="padding:18px 28px 22px;background:#FAFAFA;border-top:1px solid #EFEFEF;font-family:${POLICE};">
          <p style="margin:0;font-size:12.5px;line-height:1.6;color:#8A8A8A;">
            DealBus, la place de marché du transport de groupe<br/>
            <a href="https://dealbus.fr" style="color:#B85600;text-decoration:none;font-weight:700;">dealbus.fr</a>
            &nbsp;·&nbsp; <a href="mailto:contact@dealbus.fr" style="color:#8A8A8A;text-decoration:none;">contact@dealbus.fr</a>
          </p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 0;"><tr>
            <td style="vertical-align:middle;padding-right:12px;"><a href="${APP_STORE_URL}" target="_blank"><img src="https://dealbus.fr/img/mail/app-store-fr.png" alt="Télécharger DealBus dans l'App Store" width="120" height="38" style="display:block;border:0;font-family:${POLICE};font-size:12px;color:#B85600;"></a></td>
            <td style="vertical-align:middle;font-size:12px;line-height:1.4;color:#8A8A8A;">Bientôt disponible<br>sur Google Play</td>
          </tr></table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
