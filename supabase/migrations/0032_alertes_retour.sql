-- Alertes « retour à vide » : un client indique un trajet et une période,
-- il est prévenu par e-mail dès qu'un transporteur publie un retour à vide qui correspond.
create table if not exists alertes_retour (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references profiles(id) on delete cascade,
  depart_ville text not null,
  depart_departement text not null,
  arrivee_ville text,
  arrivee_departement text,
  date_debut date not null,
  date_fin date not null,
  passagers int not null check (passagers > 0),
  active boolean not null default true,
  notifiee_at timestamptz,
  created_at timestamptz not null default now(),
  check (date_fin >= date_debut)
);

create index if not exists alertes_retour_depart_idx on alertes_retour (depart_departement) where active;

alter table alertes_retour enable row level security;

-- Le client ne voit et ne gère que ses propres alertes.
-- Le rapprochement avec les retours publiés et le comptage côté transporteur
-- passent par le serveur (clé de service), jamais par le navigateur.
drop policy if exists "client own alertes" on alertes_retour;
create policy "client own alertes" on alertes_retour for all
  using (auth.uid() = client_id) with check (auth.uid() = client_id);
