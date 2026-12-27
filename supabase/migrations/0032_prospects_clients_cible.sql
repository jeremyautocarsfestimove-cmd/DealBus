-- ============================================================
-- 0032 : cible des prospects clients (école, mairie ou autre groupe)
-- Colonne calculée à partir du nom, donc remplie aussi pour les
-- prochains imports. Même règle que cible() dans lib/prospection-clients.ts.
-- ============================================================

alter table prospects_clients add column if not exists cible text
  generated always as (
    case
      when nom ~* '^mairie' then 'mairie'
      when nom like '% · %' or nom ~* '([ée]cole|coll[èe]ge|lyc[ée]e|scolaire)' then 'ecole'
      else 'groupe'
    end
  ) stored;

create index if not exists prospects_clients_statut_cible_idx
  on prospects_clients (statut, cible, created_at);

-- Cible de l'envoi automatique : toutes, écoles ou mairies.
alter table campagnes_auto add column if not exists cible text not null default 'toutes'
  check (cible in ('toutes', 'ecole', 'mairie'));
