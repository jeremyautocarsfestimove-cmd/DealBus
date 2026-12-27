-- ============================================================
-- 0034 : réponses des clients à la relance « Où en êtes-vous ? »
-- Écrites par le serveur seulement (lien signé du mail).
-- ============================================================

create table if not exists relance_reponses (
  id uuid primary key default gen_random_uuid(),
  demande_id uuid not null references demandes(id) on delete cascade,
  reponse text not null check (reponse in ('trop_cher', 'attend_accord', 'trouve_ailleurs')),
  budget int check (budget > 0),
  rappel_le date,
  rappel_envoye_le timestamptz,
  transporteurs_prevenus int not null default 0,
  commentaire text check (char_length(commentaire) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists relance_reponses_demande_idx on relance_reponses (demande_id, created_at desc);

alter table relance_reponses enable row level security;

create policy "admin read relance_reponses" on relance_reponses
  for select using (is_admin());
