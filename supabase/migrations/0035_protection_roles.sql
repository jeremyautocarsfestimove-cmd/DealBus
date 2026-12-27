-- Sécurité : aujourd'hui un utilisateur connecté peut modifier sa propre ligne en entier,
-- y compris son rôle (profiles.role) et le statut de validation de son entreprise (transporteurs.statut).
-- Il peut donc se passer administrateur ou se valider lui-même comme transporteur.
-- Le rôle administrateur et le statut de validation ne doivent changer que par un administrateur ou par le serveur.
-- La note moyenne et les compteurs du transporteur sont protégés de la même façon.

create or replace function proteger_role_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Seules les requêtes d'un utilisateur connecté ordinaire sont restreintes :
  -- le serveur (clé de service) et les administrateurs gardent la main.
  -- Un client peut toujours devenir transporteur en s'inscrivant (sa fiche reste à valider par DealBus) :
  -- ce qui est interdit, c'est de se donner le rôle administrateur.
  if auth.role() = 'authenticated' and not is_admin() then
    if new.role = 'admin' and (tg_op = 'INSERT' or old.role is distinct from 'admin') then
      raise exception 'Rôle non autorisé';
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
  -- pg_trigger_depth() = 1 : modification demandée directement par l'utilisateur.
  -- Les mises à jour faites par d'autres déclencheurs (note moyenne après un avis) restent permises.
  if auth.role() = 'authenticated' and not is_admin() and pg_trigger_depth() = 1 then
    if tg_op = 'INSERT' and new.statut = 'valide' then
      raise exception 'La validation est réservée à DealBus';
    end if;
    if tg_op = 'UPDATE' and (
         new.statut is distinct from old.statut
      or new.note_moyenne is distinct from old.note_moyenne
      or new.nb_avis is distinct from old.nb_avis
      or new.nb_missions is distinct from old.nb_missions
    ) then
      raise exception 'Le statut, la note et les compteurs ne peuvent pas être modifiés';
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
