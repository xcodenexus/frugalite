-- Protect the provider budget with a project-wide cap as well as the user limits.
-- 100 calls/day is a conservative pre-launch default; increase deliberately in a later migration.
create table public.ai_global_daily_usage (
  singleton boolean primary key default true check (singleton),
  usage_day date not null,
  request_count integer not null check (request_count between 1 and 100)
);
alter table public.ai_global_daily_usage enable row level security;
revoke all on public.ai_global_daily_usage from public, anon, authenticated;

create or replace function public.consume_ai_request()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_global_allowed boolean := false;
  v_user_allowed boolean := false;
begin
  if v_user_id is null then return false; end if;

  -- Keep both counters atomic. If the personal limit rejects a request, the nested
  -- exception block rolls back the project-wide increment as well.
  begin
    insert into public.ai_global_daily_usage(singleton, usage_day, request_count)
    values (true, current_date, 1)
    on conflict (singleton) do update set
      usage_day = case when public.ai_global_daily_usage.usage_day < current_date then current_date else public.ai_global_daily_usage.usage_day end,
      request_count = case when public.ai_global_daily_usage.usage_day < current_date then 1 else public.ai_global_daily_usage.request_count + 1 end
    where public.ai_global_daily_usage.usage_day < current_date or public.ai_global_daily_usage.request_count < 100
    returning true into v_global_allowed;

    if not coalesce(v_global_allowed, false) then return false; end if;

    insert into public.ai_rate_limits(user_id, hour_started_at, hour_request_count, day_started_at, day_request_count, last_request_at)
    values (v_user_id, now(), 1, now(), 1, now())
    on conflict (user_id) do update set
      hour_started_at = case when public.ai_rate_limits.hour_started_at <= now() - interval '1 hour' then now() else public.ai_rate_limits.hour_started_at end,
      hour_request_count = case when public.ai_rate_limits.hour_started_at <= now() - interval '1 hour' then 1 else public.ai_rate_limits.hour_request_count + 1 end,
      day_started_at = case when public.ai_rate_limits.day_started_at <= now() - interval '24 hours' then now() else public.ai_rate_limits.day_started_at end,
      day_request_count = case when public.ai_rate_limits.day_started_at <= now() - interval '24 hours' then 1 else public.ai_rate_limits.day_request_count + 1 end,
      last_request_at = now()
    where public.ai_rate_limits.last_request_at <= now() - interval '3 seconds'
      and (public.ai_rate_limits.hour_started_at <= now() - interval '1 hour' or public.ai_rate_limits.hour_request_count < 10)
      and (public.ai_rate_limits.day_started_at <= now() - interval '24 hours' or public.ai_rate_limits.day_request_count < 40)
    returning true into v_user_allowed;

    if not coalesce(v_user_allowed, false) then
      raise exception 'Per-user AI request limit reached' using errcode = 'P0001';
    end if;
    return true;
  exception when sqlstate 'P0001' then
    return false;
  end;
end;
$$;
revoke all on function public.consume_ai_request() from public, anon;
grant execute on function public.consume_ai_request() to authenticated;
