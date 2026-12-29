-- ============================================================
-- 0044 : chaque compte peut supprimer ses propres notifications (glisser pour supprimer, « Tout effacer »)
-- ============================================================

drop policy if exists "notifications supprimer les siennes" on public.notifications;
create policy "notifications supprimer les siennes" on public.notifications for delete using (auth.uid() = user_id);
