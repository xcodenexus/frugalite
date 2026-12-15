alter table public.chat_messages
  add column metadata jsonb not null default '{}'::jsonb;

create table public.ai_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hour_started_at timestamptz not null,
  hour_request_count integer not null check (hour_request_count between 0 and 10),
  day_started_at timestamptz not null,
  day_request_count integer not null check (day_request_count between 0 and 40),
  last_request_at timestamptz not null
);
alter table public.ai_rate_limits enable row level security;
revoke all on public.ai_rate_limits from public, anon, authenticated;

-- Atomic per-user limits: 10 requests per rolling hour, 40 per rolling day, 3 seconds apart.
create function public.consume_ai_request()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_allowed boolean := false;
begin
  if v_user_id is null then return false; end if;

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
  returning true into v_allowed;

  return coalesce(v_allowed, false);
end;
$$;
revoke all on function public.consume_ai_request() from public, anon;
grant execute on function public.consume_ai_request() to authenticated;

-- Exact, user-scoped aggregates for analytics and recaps. Numeric values are returned as strings
-- so JavaScript does not coerce PostgreSQL numeric into an imprecise IEEE-754 number.
create function public.get_financial_period_summary(p_start date, p_end date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_start is null or p_end is null or p_start > p_end or p_end - p_start > 366 then
    raise exception 'Invalid reporting period' using errcode = '22023';
  end if;

  with filtered as (
    select t.id, t.kind, t.scope, t.amount, t.transaction_date, t.description,
           t.category_id, c.name as category_name, t.income_source, t.item_name
    from public.transactions t
    left join public.categories c on c.id = t.category_id
    where t.user_id = v_user_id and t.transaction_date between p_start and p_end
  ), totals as (
    select
      count(*) as transaction_count,
      coalesce(sum(amount) filter (where kind = 'income'), 0) as income,
      coalesce(sum(amount) filter (where kind = 'expense'), 0) - coalesce(sum(amount) filter (where kind = 'refund'), 0) as expenses,
      coalesce(sum(amount) filter (where kind = 'refund'), 0) as refunds,
      coalesce(sum(amount) filter (where kind = 'savings_contribution'), 0) as savings,
      coalesce(sum(amount) filter (where kind = 'transfer'), 0) as transfers,
      coalesce(sum(amount) filter (where scope = 'business' and kind = 'income'), 0) as business_revenue,
      coalesce(sum(amount) filter (where scope = 'business' and kind = 'expense'), 0) - coalesce(sum(amount) filter (where scope = 'business' and kind = 'refund'), 0) as business_expenses
    from filtered
  )
  select jsonb_build_object(
    'transaction_count', totals.transaction_count,
    'income', totals.income::text,
    'expenses', totals.expenses::text,
    'refunds', totals.refunds::text,
    'savings_contributions', totals.savings::text,
    'transfers', totals.transfers::text,
    'net_cash_flow', (totals.income - totals.expenses - totals.savings)::text,
    'savings_rate_percent', case when totals.income > 0 then round(totals.savings * 100 / totals.income)::text else '0' end,
    'expenses_by_category', coalesce((
      select jsonb_agg(jsonb_build_object('category_id', grouped.category_id::text, 'category_name', grouped.category_name, 'amount', grouped.amount::text) order by grouped.amount desc)
      from (
        select category_id, coalesce(category_name, 'Other expenses') as category_name,
               sum(case when kind = 'refund' then -amount else amount end) as amount
        from filtered where kind in ('expense', 'refund')
        group by category_id, category_name
      ) grouped
    ), '[]'::jsonb),
    'income_by_source', coalesce((
      select jsonb_agg(jsonb_build_object('source', grouped.source, 'amount', grouped.amount::text) order by grouped.amount desc)
      from (
        select coalesce(nullif(btrim(income_source), ''), 'Unspecified source') as source, sum(amount) as amount
        from filtered where kind = 'income'
        group by coalesce(nullif(btrim(income_source), ''), 'Unspecified source')
      ) grouped
    ), '[]'::jsonb),
    'highest_expense', (
      select jsonb_build_object('id', id::text, 'description', description, 'amount', amount::text, 'transaction_date', transaction_date::text)
      from filtered where kind = 'expense' order by amount desc, transaction_date desc limit 1
    ),
    'most_frequent_items', coalesce((
      select jsonb_agg(jsonb_build_object('item', grouped.item_name, 'count', grouped.item_count) order by grouped.item_count desc, grouped.item_name)
      from (
        select btrim(item_name) as item_name, count(*) as item_count
        from filtered where kind = 'expense' and nullif(btrim(item_name), '') is not null
        group by btrim(item_name) order by count(*) desc, btrim(item_name) limit 5
      ) grouped
    ), '[]'::jsonb),
    'business_revenue', totals.business_revenue::text,
    'business_expenses', totals.business_expenses::text,
    'business_gross_profit', (totals.business_revenue - totals.business_expenses)::text
  ) into v_result from totals;

  return v_result;
end;
$$;
revoke all on function public.get_financial_period_summary(date, date) from public, anon;
grant execute on function public.get_financial_period_summary(date, date) to authenticated;
