-- ============================================================
-- 0033 : origine des demandes et changement de cible programmé
-- origine : lien du mail par lequel le client est arrivé
-- (mail-mairie, mail-asso, mail-ecole, mail-groupe, ou relance-…).
-- cible_prevue : l'envoi automatique passe à cette cible à partir
-- de la date cible_prevue_le.
-- ============================================================

alter table demandes add column if not exists origine text
  check (origine is null or origine ~ '^[a-z-]{1,40}$');

alter table campagnes_auto
  add column if not exists cible_prevue text check (cible_prevue in ('toutes', 'ecole', 'mairie')),
  add column if not exists cible_prevue_le date;
