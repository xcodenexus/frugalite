-- Extend the stable period aggregate with a daily series without changing the prior migration.
create function public.get_financial_period_summary_v2(p_start date, p_end date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_summary jsonb;
  v_trend jsonb;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  v_summary := public.get_financial_period_summary(p_start, p_end);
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
