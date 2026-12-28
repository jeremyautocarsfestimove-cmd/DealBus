-- ============================================================
-- 0043 : envoi automatique des campagnes, plafond porté de 200 à 1000 e-mails par jour
-- ============================================================

alter table campagnes_auto drop constraint if exists campagnes_auto_par_jour_check;
alter table campagnes_auto add constraint campagnes_auto_par_jour_check check (par_jour >= 1 and par_jour <= 1000);
