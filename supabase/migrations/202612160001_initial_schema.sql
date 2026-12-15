-- Frugalite initial schema. Apply with Supabase CLI or the SQL editor.
create extension if not exists pgcrypto with schema extensions;

create type public.account_kind as enum ('cash', 'bank', 'mobile_money', 'savings', 'credit', 'other');
create type public.transaction_kind as enum ('income', 'expense', 'transfer', 'refund', 'savings_contribution');
create type public.finance_scope as enum ('personal', 'business');
create type public.recap_period as enum ('week', 'month');
create type public.message_role as enum ('user', 'assistant');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  currency_code text not null default 'NGN' check (currency_code ~ '^[A-Z]{3}$'),
  timezone text not null default 'Africa/Lagos' check (char_length(timezone) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind public.account_kind not null default 'other',
  currency_code text not null default 'NGN' check (currency_code ~ '^[A-Z]{3}$'),
  opening_balance numeric(18,2) not null default 0,
  include_in_available_balance boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index accounts_user_id_idx on public.accounts(user_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('income', 'expense', 'both')),
  icon_key text not null default 'circle' check (char_length(icon_key) <= 40),
  created_at timestamptz not null default now()
);
create unique index categories_system_name_kind_idx on public.categories(name, kind) where user_id is null;
create unique index categories_user_name_kind_idx on public.categories(user_id, name, kind) where user_id is not null;
create index categories_user_id_idx on public.categories(user_id);

create table public.financial_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  target_amount numeric(18,2) not null check (target_amount > 0),
  currency_code text not null default 'NGN' check (currency_code ~ '^[A-Z]{3}$'),
  target_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index financial_goals_user_id_idx on public.financial_goals(user_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid,
  transfer_account_id uuid,
  category_id uuid references public.categories(id) on delete set null,
  goal_id uuid,
  kind public.transaction_kind not null,
  scope public.finance_scope not null default 'personal',
  amount numeric(18,2) not null check (amount > 0),
  currency_code text not null default 'NGN' check (currency_code ~ '^[A-Z]{3}$'),
  description text not null check (char_length(description) between 1 and 160),
  transaction_date date not null default current_date,
  merchant_or_recipient text check (merchant_or_recipient is null or char_length(merchant_or_recipient) <= 120),
  income_source text check (income_source is null or char_length(income_source) <= 120),
  business_project text check (business_project is null or char_length(business_project) <= 120),
  item_name text check (item_name is null or char_length(item_name) <= 120),
  notes text check (notes is null or char_length(notes) <= 1000),
  idempotency_key text check (idempotency_key is null or char_length(idempotency_key) between 8 and 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint transactions_account_owner_fk foreign key (account_id, user_id) references public.accounts(id, user_id) on delete restrict,
  constraint transactions_transfer_account_owner_fk foreign key (transfer_account_id, user_id) references public.accounts(id, user_id) on delete restrict,
  constraint transactions_goal_owner_fk foreign key (goal_id, user_id) references public.financial_goals(id, user_id) on delete restrict,
  constraint transactions_transfer_shape check (
    (kind = 'transfer' and account_id is not null and transfer_account_id is not null and account_id <> transfer_account_id)
    or (kind <> 'transfer' and transfer_account_id is null)
  ),
  constraint transactions_goal_shape check (goal_id is null or kind = 'savings_contribution')
);
create index transactions_user_date_idx on public.transactions(user_id, transaction_date desc, created_at desc);
create index transactions_user_kind_date_idx on public.transactions(user_id, kind, transaction_date desc);
create index transactions_user_category_date_idx on public.transactions(user_id, category_id, transaction_date desc);
create index transactions_user_scope_date_idx on public.transactions(user_id, scope, transaction_date desc);
create unique index transactions_idempotency_idx on public.transactions(user_id, idempotency_key) where idempotency_key is not null;

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  period_start date not null check (extract(day from period_start) = 1),
  amount numeric(18,2) not null check (amount > 0),
  currency_code text not null default 'NGN' check (currency_code ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, period_start)
);
create index budgets_user_period_idx on public.budgets(user_id, period_start desc);

create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Money chat' check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index chat_conversations_user_updated_idx on public.chat_conversations(user_id, updated_at desc);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.message_role not null,
  content text not null check (char_length(content) between 1 and 12000),
  provider text check (provider is null or char_length(provider) <= 40),
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.chat_conversations(id, user_id) on delete cascade
);
create index chat_messages_conversation_created_idx on public.chat_messages(conversation_id, created_at);

create table public.recap_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period public.recap_period not null,
  period_start date not null,
  period_end date not null,
  metrics jsonb not null default '{}'::jsonb,
  narrative text check (narrative is null or char_length(narrative) <= 12000),
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  unique (user_id, period, period_start)
);
create index recap_reports_user_period_idx on public.recap_reports(user_id, period, period_start desc);

create table public.transaction_history (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('updated', 'deleted')),
  old_record jsonb not null,
  recorded_at timestamptz not null default now()
  -- Keep the transaction UUID even after deletion so the audit snapshot remains traceable.
  -- Ownership is enforced by RLS on user_id and written only by the server trigger.
);
create index transaction_history_user_date_idx on public.transaction_history(user_id, recorded_at desc);

create function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger accounts_set_updated_at before update on public.accounts for each row execute function public.set_updated_at();
create trigger financial_goals_set_updated_at before update on public.financial_goals for each row execute function public.set_updated_at();
create trigger transactions_set_updated_at before update on public.transactions for each row execute function public.set_updated_at();
create trigger budgets_set_updated_at before update on public.budgets for each row execute function public.set_updated_at();
create trigger conversations_set_updated_at before update on public.chat_conversations for each row execute function public.set_updated_at();

create function public.keep_transaction_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.transaction_history(transaction_id, user_id, action, old_record)
  values (old.id, old.user_id, case when tg_op = 'DELETE' then 'deleted' else 'updated' end, to_jsonb(old));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.keep_transaction_history() from public, anon, authenticated;
create trigger transactions_keep_history before update or delete on public.transactions for each row execute function public.keep_transaction_history();

create function public.validate_transaction_category_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories c
    where c.id = new.category_id and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'Invalid category for transaction owner' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_transaction_category_owner() from public, anon, authenticated;
create trigger transactions_validate_category before insert or update of category_id, user_id on public.transactions
for each row execute function public.validate_transaction_category_owner();

create function public.validate_budget_category_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.categories c
    where c.id = new.category_id and (c.user_id is null or c.user_id = new.user_id)
  ) then
    raise exception 'Invalid category for budget owner' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_budget_category_owner() from public, anon, authenticated;
create trigger budgets_validate_category before insert or update of category_id, user_id on public.budgets
for each row execute function public.validate_budget_category_owner();

create function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80));
  return new;
end;
$$;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
create trigger auth_user_profile after insert on auth.users for each row execute function public.create_profile_for_new_user();

insert into public.categories(user_id, name, kind, icon_key) values
  (null, 'Food & groceries', 'expense', 'utensils'),
  (null, 'Transportation', 'expense', 'car'),
  (null, 'Mobile data & airtime', 'expense', 'smartphone'),
  (null, 'Housing', 'expense', 'house'),
  (null, 'Bills & utilities', 'expense', 'zap'),
  (null, 'Shopping & lifestyle', 'expense', 'shopping-bag'),
  (null, 'Entertainment', 'expense', 'ticket'),
  (null, 'Gifts & assistance', 'expense', 'heart-handshake'),
  (null, 'Business expenses', 'expense', 'briefcase-business'),
  (null, 'Health', 'expense', 'heart-pulse'),
  (null, 'Education', 'expense', 'book-open'),
  (null, 'Other expenses', 'expense', 'circle'),
  (null, 'Salary', 'income', 'briefcase'),
  (null, 'Business revenue', 'income', 'store'),
  (null, 'Freelance', 'income', 'laptop'),
  (null, 'Gifts received', 'income', 'gift'),
  (null, 'Other income', 'income', 'circle-dollar-sign');

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.financial_goals enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.recap_reports enable row level security;
alter table public.transaction_history enable row level security;

create policy "profiles read own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "accounts own all" on public.accounts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "categories read defaults and own" on public.categories for select to authenticated using (user_id is null or user_id = (select auth.uid()));
create policy "categories own insert" on public.categories for insert to authenticated with check (user_id = (select auth.uid()));
create policy "categories own update" on public.categories for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "categories own delete" on public.categories for delete to authenticated using (user_id = (select auth.uid()));
create policy "goals own all" on public.financial_goals for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "transactions own all" on public.transactions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "budgets own all" on public.budgets for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "conversations own all" on public.chat_conversations for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "messages own all" on public.chat_messages for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "recaps own all" on public.recap_reports for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "history read own" on public.transaction_history for select to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.profiles, public.accounts, public.categories,
  public.financial_goals, public.transactions, public.budgets, public.chat_conversations,
  public.chat_messages, public.recap_reports to authenticated;
grant select on public.transaction_history to authenticated;
