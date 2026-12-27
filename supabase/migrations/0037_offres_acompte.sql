-- Acompte demandé au client à la réservation, indiqué par le transporteur dans son offre (CGU 1.2, article 13) :
-- 0 = aucun acompte, 30 ou 50 = pourcentage du prix. Vide pour les offres antérieures.
alter table public.offres add column if not exists acompte smallint check (acompte in (0, 30, 50));
