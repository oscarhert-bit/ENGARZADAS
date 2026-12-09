-- Gastos de la operación (datos privados: solo la administradora).
-- charged_clp = lo que se le cobró a la clienta por ese gasto (solo despachos); cuenta como ingreso.
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  spent_on date not null default ((now() at time zone 'America/Santiago')::date),
  item text not null check (length(btrim(item)) > 0),
  category text not null default 'Otros',
  amount_clp integer not null check (amount_clp > 0),
  charged_clp integer not null default 0 check (charged_clp >= 0)
);

create index if not exists expenses_spent_on_idx on public.expenses (spent_on desc);

alter table public.expenses enable row level security;

drop policy if exists "admin gestiona gastos" on public.expenses;
create policy "admin gestiona gastos" on public.expenses
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.expenses from anon;
