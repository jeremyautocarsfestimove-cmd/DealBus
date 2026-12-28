-- ============================================================
-- 0042 : newsletters clients et transporteurs
-- Écrites par le serveur seulement ; l'administration peut lire.
-- ============================================================

create table if not exists newsletter_abonnes (
  id uuid primary key default gen_random_uuid(),
  liste text not null check (liste in ('clients', 'transporteurs')),
  email text not null check (email = lower(email)),
  source text not null check (source in ('compte', 'site')),
  statut text not null default 'en_attente' check (statut in ('en_attente', 'inscrit', 'stop', 'erreur')),
  confirmation_envoyee_le timestamptz,
  confirme_le timestamptz,                            -- preuve du consentement (inscription depuis le site)
  created_at timestamptz not null default now(),
  unique (liste, email)
);
create index if not exists newsletter_abonnes_statut_idx on newsletter_abonnes (liste, statut);
create index if not exists newsletter_abonnes_email_idx on newsletter_abonnes (email);

-- Une ligne par numéro et par adresse : personne ne reçoit deux fois le même numéro.
create table if not exists newsletter_envois (
  id uuid primary key default gen_random_uuid(),
  numero text not null,
  abonne_id uuid not null references newsletter_abonnes(id) on delete cascade,
  statut text not null default 'envoye' check (statut in ('envoye', 'erreur')),
  created_at timestamptz not null default now(),
  unique (numero, abonne_id)
);

alter table newsletter_abonnes enable row level security;
alter table newsletter_envois enable row level security;

create policy "admin read newsletter_abonnes" on newsletter_abonnes for select using (is_admin());
create policy "admin read newsletter_envois" on newsletter_envois for select using (is_admin());
