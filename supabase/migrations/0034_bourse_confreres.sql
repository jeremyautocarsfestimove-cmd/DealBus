-- Bourse entre confrères : un transporteur publie une mission qu'il ne peut pas assurer,
-- un confrère abonné la reprend. Réservée aux transporteurs, jamais visible du public.
-- Rien ne s'affiche tant que la variable NEXT_PUBLIC_BOURSE n'est pas activée.

-- Abonnement à la bourse (9,99 € HT par mois, payé par Stripe).
-- Table à part : le transporteur peut la lire mais pas la modifier, seul le serveur écrit.
create table if not exists abonnements_bourse (
  transporteur_id uuid primary key references transporteurs(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text unique,
  statut text not null default 'incomplete',   -- statut Stripe : active, trialing, past_due, canceled…
  jusqua timestamptz,                          -- fin de la période payée
  updated_at timestamptz not null default now()
);
alter table abonnements_bourse enable row level security;
drop policy if exists "transporteur lit son abonnement" on abonnements_bourse;
create policy "transporteur lit son abonnement" on abonnements_bourse for select using (auth.uid() = transporteur_id);

create table if not exists missions_confreres (
  id uuid primary key default gen_random_uuid(),
  auteur_id uuid not null references transporteurs(id) on delete cascade,
  type text not null check (type in ('transfert', 'journee', 'sejour')),
  depart_adresse text not null,
  depart_departement text,
  arrivee_adresse text not null,
  date_mission date not null,
  heure time,
  places int not null check (places > 0),
  nb_vehicules int not null default 1 check (nb_vehicules > 0),
  prix_ht numeric(10,2) not null check (prix_ht > 0),
  precisions text,
  statut text not null default 'publiee' check (statut in ('publiee', 'reprise', 'annulee')),
  repreneur_id uuid references transporteurs(id),
  reprise_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists missions_confreres_date_idx on missions_confreres (date_mission) where statut = 'publiee';

-- Aucune règle de lecture directe : l'auteur reste anonyme jusqu'à la reprise,
-- donc toutes les lectures et écritures passent par le serveur, qui vérifie l'abonnement.
alter table missions_confreres enable row level security;
