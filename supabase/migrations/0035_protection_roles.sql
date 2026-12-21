-- Sécurité : aujourd'hui un utilisateur connecté peut modifier sa propre ligne en entier,
-- y compris son rôle (profiles.role) et le statut de validation de son entreprise (transporteurs.statut).
-- Il peut donc se passer administrateur ou se valider lui-même comme transporteur.
-- Ces deux colonnes ne doivent changer que par un administrateur ou par le serveur.

create or replace function proteger_role_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Seules les requêtes d'un utilisateur connecté ordinaire sont restreintes :
  -- le serveur (clé de service) et les administrateurs gardent la main.
  if auth.role() = 'authenticated' and not is_admin() then
    if tg_op = 'INSERT' and new.role = 'admin' then
      raise exception 'Rôle non autorisé';
    end if;
    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Le rôle ne peut pas être modifié';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_role_profil on profiles;
create trigger trg_proteger_role_profil before insert or update on profiles
  for each row execute function proteger_role_profil();

create or replace function proteger_statut_transporteur() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated' and not is_admin() then
    if tg_op = 'INSERT' and new.statut = 'valide' then
      raise exception 'La validation est réservée à DealBus';
    end if;
    if tg_op = 'UPDATE' and new.statut is distinct from old.statut then
      raise exception 'Le statut ne peut pas être modifié';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_statut_transporteur on transporteurs;
create trigger trg_proteger_statut_transporteur before insert or update on transporteurs
  for each row execute function proteger_statut_transporteur();

-- Réservation d'un retour à vide : le client ne doit pas pouvoir se valider lui-même
-- (cela lui donnerait les coordonnées du transporteur sans son accord et sans payer les frais).
-- Seul changement permis au client : redemander un trajet après un refus.
create or replace function proteger_statut_reservation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated' and not is_admin() then
    if tg_op = 'INSERT' and new.statut <> 'en_attente' then
      raise exception 'Statut de réservation non autorisé';
    end if;
    if tg_op = 'UPDATE' and new.statut is distinct from old.statut
       and not (auth.uid() = old.client_id and old.statut = 'refusee' and new.statut = 'en_attente') then
      raise exception 'Le statut de la réservation ne peut pas être modifié';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_statut_reservation on reservations_retour;
create trigger trg_proteger_statut_reservation before insert or update on reservations_retour
  for each row execute function proteger_statut_reservation();
