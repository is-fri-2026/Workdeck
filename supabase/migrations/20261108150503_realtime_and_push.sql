-- Workdeck: Broadcast and push triggers, and Realtime channel authorization.
-- Source: docs/DB.md section 7.

-- ----------------------------------------------------------------------
-- 7.2 Broadcast and push triggers
-- ----------------------------------------------------------------------

create function private.broadcast_order_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  perform realtime.send(
    payload => jsonb_build_object(
      'table', tg_table_name,
      'operation', tg_op,
      'order_id', case
        when tg_table_name = 'work_orders' then v_row ->> 'id'
        else v_row ->> 'work_order_id'
      end,
      'technician_id', v_row ->> 'technician_id'
    ),
    event => 'order_changed',
    topic => 'company:' || (v_row ->> 'company_id') || ':orders',
    private => true
  );
  return null;
end;
$$;

create trigger work_orders_broadcast
after insert or update on public.work_orders
for each row execute function private.broadcast_order_change();

create trigger order_technicians_broadcast
after insert or update or delete on public.order_technicians
for each row execute function private.broadcast_order_change();

create trigger technician_breaks_broadcast
after insert or update on public.technician_breaks
for each row execute function private.broadcast_order_change();

create function private.dispatch_notification()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_project_url text;
  v_secret_key text;
begin
  perform realtime.send(
    payload => jsonb_build_object(
      'id', new.id,
      'type', new.type,
      'work_order_id', new.work_order_id,
      'title', new.title,
      'body', new.body,
      'created_at', new.created_at
    ),
    event => 'notification_created',
    topic => 'user:' || new.recipient_id::text || ':notifications',
    private => true
  );

  if exists (select 1 from public.push_tokens t where t.user_id = new.recipient_id) then
    select s.decrypted_secret into strict v_project_url
    from vault.decrypted_secrets s where s.name = 'project_url';

    select s.decrypted_secret into strict v_secret_key
    from vault.decrypted_secrets s where s.name = 'secret_key';

    perform net.http_post(
      url := v_project_url || '/functions/v1/send-push',
      body := jsonb_build_object('notification_id', new.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', v_secret_key
      )
    );
  end if;

  return null;
exception
  when others then
    raise warning 'dispatch_notification failed for %: %', new.id, sqlerrm;
    return null;
end;
$$;

create trigger notifications_dispatch
after insert on public.notifications
for each row execute function private.dispatch_notification();

revoke all on function
  private.broadcast_order_change(),
  private.dispatch_notification()
from public;

-- ----------------------------------------------------------------------
-- 7.3 Channel authorization
-- ----------------------------------------------------------------------

create policy workdeck_realtime_receive on realtime.messages
for select to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and (
    (select realtime.topic())
      = 'user:' || (select private.active_user_id())::text || ':notifications'
    or (select realtime.topic())
      = 'company:' || (select private.managed_company_id())::text || ':orders'
  )
);
