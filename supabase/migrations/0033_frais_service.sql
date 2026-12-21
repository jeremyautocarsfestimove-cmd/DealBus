-- Frais de service payés en ligne par le client (modèle « frais de service seuls »).
-- Rien ne change tant que la variable NEXT_PUBLIC_FRAIS_SERVICE n'est pas activée.

create table if not exists frais_paiements (
  id uuid primary key default gen_random_uuid(),
  cible text not null check (cible in ('offre', 'retour')),
  offre_id uuid references offres(id) on delete set null,
  reservation_id uuid references reservations_retour(id) on delete set null,
  demande_id uuid references demandes(id) on delete set null,
  client_id uuid not null references profiles(id),
  transporteur_id uuid references transporteurs(id),
  prix_transport numeric(10,2) not null,
  taux numeric(5,2) not null,
  frais_ht numeric(10,2) not null,
  tva numeric(10,2) not null,
  frais_ttc numeric(10,2) not null,
  -- en_attente : session Stripe ouverte ; en_cours : paiement reçu, réservation en cours d'enregistrement ;
  -- paye : réservation enregistrée ; a_traiter : payé mais réservation impossible (à régler à la main)
  statut text not null default 'en_attente' check (statut in ('en_attente', 'en_cours', 'paye', 'a_traiter')),
  stripe_session_id text unique,
  stripe_payment_intent text,
  -- Preuve du consentement recueilli avant paiement
  renonciation_retractation_at timestamptz not null,
  conditions_acceptees_at timestamptz not null,
  grille_version text not null,
  ip text,
  paye_at timestamptz,
  created_at timestamptz not null default now(),
  check ((cible = 'offre' and offre_id is not null) or (cible = 'retour' and reservation_id is not null))
);

create index if not exists frais_paiements_client_idx on frais_paiements (client_id);

alter table frais_paiements enable row level security;
-- Le client consulte ses propres paiements. Toute écriture passe par le serveur.
drop policy if exists "client lit ses frais" on frais_paiements;
create policy "client lit ses frais" on frais_paiements for select using (auth.uid() = client_id);

-- Mission : montant des frais payés par le client (la commission du transporteur vaut alors 0)
alter table missions add column if not exists frais_client_ttc numeric(10,2);
alter table missions add column if not exists frais_paiement_id uuid references frais_paiements(id);

-- Retour à vide : nouvel état « a_payer » entre l'accord du transporteur et le paiement des frais
alter table reservations_retour drop constraint if exists reservations_retour_statut_check;
alter table reservations_retour add constraint reservations_retour_statut_check
  check (statut in ('en_attente', 'a_payer', 'validee', 'refusee'));
