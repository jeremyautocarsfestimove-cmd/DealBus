-- Retours à vide : prise en charge ou dépose en chemin.
-- Le transporteur fixe, à la publication, jusqu'à quelle distance du trajet il accepte de passer.
alter table retours_vide add column if not exists perimetre_km integer not null default 0
  check (perimetre_km between 0 and 50);

-- Lieux demandés par le client, vérifiés par le serveur avant enregistrement.
alter table reservations_retour
  add column if not exists prise_en_charge text,
  add column if not exists depose text,
  add column if not exists ecart_km integer;

-- Ces lieux ne s'écrivent que par le serveur, qui contrôle la distance au trajet.
create or replace function public.proteger_statut_reservation()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.role() = 'authenticated' and not is_admin() then
    if tg_op = 'INSERT' and new.statut <> 'en_attente' then
      raise exception 'Statut de réservation non autorisé';
    end if;
    if tg_op = 'UPDATE' and new.statut is distinct from old.statut
       and not (auth.uid() = old.client_id and old.statut = 'refusee' and new.statut = 'en_attente') then
      raise exception 'Le statut de la réservation ne peut pas être modifié';
    end if;
    if tg_op = 'INSERT' then
      new.prise_en_charge := null; new.depose := null; new.ecart_km := null;
    else
      new.prise_en_charge := old.prise_en_charge; new.depose := old.depose; new.ecart_km := old.ecart_km;
    end if;
  end if;
  return new;
end $$;
