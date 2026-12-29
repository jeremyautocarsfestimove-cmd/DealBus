-- ============================================================
-- 0046 : anonymat des transporteurs avant la réservation
-- La règle « read transporteurs valides » laissait tout compte connecté lire la fiche complète
-- (raison sociale, SIREN, tarifs) de chaque transporteur validé en interrogeant la base directement.
-- Désormais : le transporteur lit sa fiche, l'administration lit tout, et un client lit la fiche
-- du seul transporteur avec qui il a une mission. Avant la réservation, les clients passent par
-- la vue transporteurs_anonymes (numéro, département, note), inchangée.
-- ============================================================

drop policy if exists "read transporteurs valides" on public.transporteurs;
drop policy if exists "transporteur lu par le client de sa mission" on public.transporteurs;
create policy "transporteur lu par le client de sa mission" on public.transporteurs for select using (
  exists (select 1 from public.missions m where m.transporteur_id = transporteurs.id and (m.client_id = auth.uid() or est_client_demande(m.demande_id)))
);
