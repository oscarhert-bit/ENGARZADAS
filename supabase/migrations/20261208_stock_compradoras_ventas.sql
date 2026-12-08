-- Stock por pieza + compradoras + ventas/reservas (datos privados: solo la administradora).

alter table public.products
  add column if not exists stock integer check (stock is null or stock >= 0);

create table if not exists public.buyers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  email text not null default '',
  address text not null default '',
  commune text not null default '',
  pickup boolean not null default false,
  notes text not null default '',
  marketing_ok boolean not null default false
);
create unique index if not exists buyers_phone_key on public.buyers (phone);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id text references public.products (id) on delete set null,
  product_sku text not null,
  product_name text not null,
  price_clp integer not null default 0,
  qty integer not null default 1 check (qty > 0),
  status text not null check (status in ('Reservado', 'Vendido', 'Cancelado')),
  buyer_id uuid references public.buyers (id) on delete set null,
  dispatched boolean not null default false,
  note text not null default ''
);

alter table public.buyers enable row level security;
alter table public.sales enable row level security;

drop policy if exists "admin gestiona compradoras" on public.buyers;
create policy "admin gestiona compradoras" on public.buyers
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "admin gestiona ventas" on public.sales;
create policy "admin gestiona ventas" on public.sales
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Registra una reserva o venta: guarda/reutiliza la compradora, descuenta stock y actualiza el estado.
create or replace function public.register_sale(
  p_product_id text, p_status text, p_qty integer, p_buyer jsonb
) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_prod public.products%rowtype;
  v_buyer_id uuid;
  v_new_stock integer;
  v_new_status text;
  v_sale_id uuid;
begin
  if not public.is_admin() then raise exception 'Sin permiso'; end if;
  if p_status not in ('Reservado', 'Vendido') then raise exception 'Estado no válido'; end if;
  if coalesce(p_qty, 0) < 1 then raise exception 'La cantidad debe ser al menos 1'; end if;

  select * into v_prod from public.products where id = p_product_id for update;
  if not found then raise exception 'La pieza no existe'; end if;
  if v_prod.stock is not null and p_qty > v_prod.stock then
    raise exception 'Solo quedan % unidades de esta pieza', v_prod.stock;
  end if;

  if p_buyer is not null and coalesce(p_buyer->>'phone', '') <> '' then
    if coalesce(p_buyer->>'id', '') <> '' then
      v_buyer_id := (p_buyer->>'id')::uuid;
      update public.buyers set
        name = p_buyer->>'name', phone = p_buyer->>'phone',
        email = coalesce(p_buyer->>'email', ''), address = coalesce(p_buyer->>'address', ''),
        commune = coalesce(p_buyer->>'commune', ''), pickup = coalesce((p_buyer->>'pickup')::boolean, false),
        notes = coalesce(p_buyer->>'notes', ''), marketing_ok = coalesce((p_buyer->>'marketing_ok')::boolean, false)
      where id = v_buyer_id;
    else
      insert into public.buyers (name, phone, email, address, commune, pickup, notes, marketing_ok)
      values (p_buyer->>'name', p_buyer->>'phone', coalesce(p_buyer->>'email', ''),
              coalesce(p_buyer->>'address', ''), coalesce(p_buyer->>'commune', ''),
              coalesce((p_buyer->>'pickup')::boolean, false), coalesce(p_buyer->>'notes', ''),
              coalesce((p_buyer->>'marketing_ok')::boolean, false))
      on conflict (phone) do update set
        name = excluded.name,
        email = case when excluded.email <> '' then excluded.email else buyers.email end,
        address = case when excluded.address <> '' then excluded.address else buyers.address end,
        commune = case when excluded.commune <> '' then excluded.commune else buyers.commune end,
        pickup = excluded.pickup,
        notes = case when excluded.notes <> '' then excluded.notes else buyers.notes end,
        marketing_ok = buyers.marketing_ok or excluded.marketing_ok
      returning id into v_buyer_id;
    end if;
  end if;

  if v_prod.stock is not null then
    v_new_stock := v_prod.stock - p_qty;
    v_new_status := case when v_new_stock = 0 then p_status else v_prod.status end;
  else
    v_new_stock := null;
    v_new_status := p_status;
  end if;

  insert into public.sales (product_id, product_sku, product_name, price_clp, qty, status, buyer_id)
  values (v_prod.id, v_prod.sku, v_prod.name, v_prod.price_clp, p_qty, p_status, v_buyer_id)
  returning id into v_sale_id;

  update public.products set stock = v_new_stock, status = v_new_status
  where id = v_prod.id returning * into v_prod;

  return jsonb_build_object('sale_id', v_sale_id, 'product', to_jsonb(v_prod));
end $$;

-- Una reserva pasa a vendida.
create or replace function public.mark_sale_sold(p_sale_id uuid) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  v_prod public.products%rowtype;
begin
  if not public.is_admin() then raise exception 'Sin permiso'; end if;
  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found or v_sale.status <> 'Reservado' then raise exception 'Esta reserva ya no se puede cambiar'; end if;
  update public.sales set status = 'Vendido' where id = p_sale_id;

  select * into v_prod from public.products where id = v_sale.product_id for update;
  if found and v_prod.status = 'Reservado'
     and not exists (select 1 from public.sales s where s.product_id = v_prod.id and s.status = 'Reservado') then
    update public.products set status = 'Vendido' where id = v_prod.id returning * into v_prod;
  end if;
  return case when v_prod.id is null then null else to_jsonb(v_prod) end;
end $$;

-- Cancela una reserva o venta: devuelve las unidades al stock y la pieza vuelve a estar disponible.
create or replace function public.cancel_sale(p_sale_id uuid) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  v_sale public.sales%rowtype;
  v_prod public.products%rowtype;
  v_new_status text;
begin
  if not public.is_admin() then raise exception 'Sin permiso'; end if;
  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found or v_sale.status = 'Cancelado' then raise exception 'Este pedido ya estaba cancelado'; end if;
  update public.sales set status = 'Cancelado' where id = p_sale_id;

  select * into v_prod from public.products where id = v_sale.product_id for update;
  if found then
    v_new_status := v_prod.status;
    if v_prod.status in ('Reservado', 'Vendido')
       and (v_prod.stock is not null
            or not exists (select 1 from public.sales s where s.product_id = v_prod.id and s.status in ('Reservado', 'Vendido'))) then
      v_new_status := 'Disponible';
    end if;
    update public.products
    set stock = case when stock is null then null else stock + v_sale.qty end, status = v_new_status
    where id = v_prod.id returning * into v_prod;
  end if;
  return case when v_prod.id is null then null else to_jsonb(v_prod) end;
end $$;

revoke all on function public.register_sale(text, text, integer, jsonb) from public, anon;
revoke all on function public.mark_sale_sold(uuid) from public, anon;
revoke all on function public.cancel_sale(uuid) from public, anon;
grant execute on function public.register_sale(text, text, integer, jsonb) to authenticated;
grant execute on function public.mark_sale_sold(uuid) to authenticated;
grant execute on function public.cancel_sale(uuid) to authenticated;
