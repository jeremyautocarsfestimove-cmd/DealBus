-- ============================================================
-- 0045 : contre-offre du client sur une offre de devis (baisse de 10 % au plus)
-- Le transporteur règle dans ses paramètres la baisse qu'il accepte d'office (0, 5 ou 10 %).
-- Dans cette limite la réservation est conclue aussitôt ; au-delà, il a 48 h pour répondre.
-- Écritures par le serveur seulement.
-- ============================================================

-- Réglage du transporteur, dans une table à part : la fiche transporteur est lisible par les autres comptes,
-- et le client ne doit pas connaître la baisse acceptée d'office.
create table if not exists public.transporteur_reglages (
  transporteur_id uuid primary key references public.transporteurs(id) on delete cascade,
  contre_offre_auto smallint not null default 0 check (contre_offre_auto in (0, 5, 10)),
  updated_at timestamptz not null default now()
);
alter table public.transporteur_reglages enable row level security;
drop policy if exists "reglages du transporteur" on public.transporteur_reglages;
create policy "reglages du transporteur" on public.transporteur_reglages for all using (auth.uid() = transporteur_id) with check (auth.uid() = transporteur_id);
drop policy if exists "reglages lecture admin" on public.transporteur_reglages;
create policy "reglages lecture admin" on public.transporteur_reglages for select using (is_admin());

create table if not exists public.contre_offres (
  id uuid primary key default gen_random_uuid(),
  offre_id uuid not null references public.offres(id) on delete cascade,
  demande_id uuid not null references public.demandes(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  transporteur_id uuid not null references public.transporteurs(id) on delete cascade,
  prix_initial numeric(10,2) not null check (prix_initial > 0),
  prix_propose numeric(10,2) not null check (prix_propose > 0 and prix_propose < prix_initial and prix_propose >= prix_initial * 0.9),
  statut text not null default 'en_attente' check (statut in ('en_attente', 'acceptee', 'acceptee_auto', 'refusee', 'retiree', 'expiree')),
  expire_le timestamptz not null,
  repondu_le timestamptz,
  engagement_texte text,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Une seule contre-offre en attente par demande, et une seule par offre (sauf si le client l'a retirée)
create unique index if not exists contre_offres_une_en_attente on public.contre_offres (demande_id) where statut = 'en_attente';
create unique index if not exists contre_offres_une_par_offre on public.contre_offres (offre_id) where statut <> 'retiree';
create index if not exists contre_offres_transporteur_idx on public.contre_offres (transporteur_id, statut);

alter table public.contre_offres enable row level security;

drop policy if exists "contre_offres lecture client" on public.contre_offres;
create policy "contre_offres lecture client" on public.contre_offres for select using (auth.uid() = client_id);
drop policy if exists "contre_offres lecture transporteur" on public.contre_offres;
create policy "contre_offres lecture transporteur" on public.contre_offres for select using (auth.uid() = transporteur_id);
drop policy if exists "contre_offres lecture admin" on public.contre_offres;
create policy "contre_offres lecture admin" on public.contre_offres for select using (is_admin());
