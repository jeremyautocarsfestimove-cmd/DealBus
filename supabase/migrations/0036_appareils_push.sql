-- Appareils inscrits aux notifications de l'appli (iOS et Android).
-- Un appareil est rattaché au compte connecté au moment de l'inscription ; il est retiré à la déconnexion
-- ou quand Firebase le signale comme invalide.
create table if not exists public.appareils_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cible text not null unique,                         -- identifiant d'installation Firebase, ou jeton FCM (ancien mode)
  type text not null default 'fid' check (type in ('fid', 'token')),
  plateforme text check (plateforme in ('ios', 'android')),
  created_at timestamptz not null default now(),
  vu_at timestamptz not null default now()
);
create index if not exists appareils_push_user_idx on public.appareils_push (user_id);

alter table public.appareils_push enable row level security;
-- Lecture et retrait de ses propres appareils. L'inscription passe par le serveur (/api/push/appareil).
drop policy if exists "appareils own select" on public.appareils_push;
create policy "appareils own select" on public.appareils_push for select using (auth.uid() = user_id);
drop policy if exists "appareils own delete" on public.appareils_push;
create policy "appareils own delete" on public.appareils_push for delete using (auth.uid() = user_id);
