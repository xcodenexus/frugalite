begin;

-- Preserve existing labels for historical records, but remove account tracking
-- from the authenticated product/API surface.
alter table public.accounts rename to accounts_legacy;
drop policy if exists "accounts own all" on public.accounts_legacy;
revoke all on table public.accounts_legacy from anon, authenticated;
alter table public.accounts_legacy enable row level security;

-- Existing transfer rows stay stored for historical preservation, but no new
-- transfer can be created through the app or direct authenticated API calls.
create function public.reject_new_internal_transfers()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'transfer' and (tg_op = 'INSERT' or old.kind <> 'transfer') then
    raise exception 'Internal transfers are not supported';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_new_internal_transfers() from public, anon, authenticated;
create trigger transactions_reject_new_transfers
before insert or update of kind on public.transactions
for each row execute function public.reject_new_internal_transfers();

-- Legacy transfers should not make an otherwise empty month look active.
create or replace function public.get_financial_period_summary_v2(p_start date, p_end date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_summary jsonb;
  v_trend jsonb;
  v_legacy_transfer_count integer;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  v_summary := public.get_financial_period_summary(p_start, p_end);
  select count(*)::integer into v_legacy_transfer_count
  from public.transactions
  where user_id = v_user_id and transaction_date between p_start and p_end and kind = 'transfer';
  v_summary := jsonb_set(
    v_summary,
    '{transaction_count}',
    to_jsonb(greatest(0, (v_summary->>'transaction_count')::integer - v_legacy_transfer_count))
  );
  select coalesce(jsonb_agg(jsonb_build_object('date', grouped.day::text, 'amount', grouped.amount::text) order by grouped.day), '[]'::jsonb)
  into v_trend
  from (
    select transaction_date as day, sum(case when kind = 'refund' then -amount else amount end) as amount
    from public.transactions
    where user_id = v_user_id and transaction_date between p_start and p_end and kind in ('expense', 'refund')
    group by transaction_date order by transaction_date
  ) grouped;
  return v_summary || jsonb_build_object('daily_expense_trend', v_trend);
end;
$$;
revoke all on function public.get_financial_period_summary_v2(date, date) from public, anon;
grant execute on function public.get_financial_period_summary_v2(date, date) to authenticated;

commit;
