-- El despacho se anota en cada venta (no como gasto):
-- shipping_cost_clp = lo que se le paga a Blue; shipping_charged_clp = lo que se le cobra a la clienta.
alter table public.sales
  add column if not exists shipping_cost_clp integer not null default 0 check (shipping_cost_clp >= 0),
  add column if not exists shipping_charged_clp integer not null default 0 check (shipping_charged_clp >= 0);
