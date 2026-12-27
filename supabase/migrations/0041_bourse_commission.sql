-- Bourse entre confrères à la commission (plus d'abonnement) :
-- la commission est due par le transporteur qui reprend la mission, au barème d'un transport classique.
alter table public.missions_confreres
  add column if not exists commission_taux numeric,
  add column if not exists commission_montant numeric,
  add column if not exists facture_id uuid references public.factures(id),
  add column if not exists facturation_erreur text;

-- Une facture porte soit sur une mission client, soit sur une mission entre confrères
alter table public.factures alter column mission_id drop not null;
alter table public.factures add column if not exists mission_confrere_id uuid unique references public.missions_confreres(id);
alter table public.factures drop constraint if exists factures_origine;
alter table public.factures add constraint factures_origine check (mission_id is not null or mission_confrere_id is not null);
