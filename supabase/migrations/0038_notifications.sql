-- Notifications affichées dans l'appli (cloche) : une ligne par notification envoyée à un compte.
-- Écrites par le serveur au moment de l'envoi ; chaque compte ne lit et ne marque comme lues que les siennes.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titre text not null,
  corps text not null default '',
  lien text,
  lu_le timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_date on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "notifications lire les siennes" on public.notifications;
create policy "notifications lire les siennes" on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "notifications marquer les siennes" on public.notifications;
create policy "notifications marquer les siennes" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
