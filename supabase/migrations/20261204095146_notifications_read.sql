-- TEC-16: mark notifications as read (docs/db.md 8.4, conventions in 8.1).
-- No new tables, so no RLS changes. Clients keep SELECT only on notifications, and this is
-- their one write path. Identity comes from private.active_user_id(), never from a parameter.

create function private.mark_notifications_read(p_notification_ids uuid[] default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.active_user_id();
begin
  if v_user is null then
    raise exception 'not_authorized';
  end if;

  -- null marks all of the caller's notifications. IDs of other users match nothing.
  update public.notifications
  set read_at = now()
  where recipient_id = v_user
    and read_at is null
    and (p_notification_ids is null or id = any (p_notification_ids));
end;
$$;

revoke all on function private.mark_notifications_read(uuid[]) from public;
grant execute on function private.mark_notifications_read(uuid[]) to authenticated;

create function public.mark_notifications_read(p_notification_ids uuid[] default null)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.mark_notifications_read(p_notification_ids);
$$;

revoke all on function public.mark_notifications_read(uuid[]) from public, anon, service_role;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;
