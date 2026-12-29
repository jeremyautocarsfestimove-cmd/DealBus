-- Retours à vide et bourse entre confrères : modification et suppression motivée par l'auteur,
-- retrait motivé d'une demande de réservation par le client.
alter table retours_vide add column if not exists annulation_motif text, add column if not exists annule_at timestamptz;
alter table missions_confreres add column if not exists annulation_motif text, add column if not exists annulee_at timestamptz;
alter table reservations_retour add column if not exists annulation_motif text;
alter table reservations_retour drop constraint if exists reservations_retour_statut_check;
alter table reservations_retour add constraint reservations_retour_statut_check
  check (statut in ('en_attente', 'a_payer', 'validee', 'refusee', 'annulee'));
