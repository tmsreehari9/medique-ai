create table public.suppliers(id uuid primary key default gen_random_uuid(), name text not null unique, phone text, email text);
create table public.purchase_orders(id uuid primary key default gen_random_uuid(),
 supplier_id uuid not null references public.suppliers(id), item_id uuid not null references public.inventory_items(id),
 quantity int not null check(quantity>0), status text not null default 'ordered' check(status in('ordered','received','cancelled')),
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), received_at timestamptz);
alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
create policy s on public.suppliers for select using(public.has_any_role(array['inventory_manager','super_admin']::public.app_role[]));
create policy w on public.suppliers for insert with check(public.has_any_role(array['inventory_manager','super_admin']::public.app_role[]));
create policy s on public.purchase_orders for select using(public.has_any_role(array['inventory_manager','super_admin']::public.app_role[]));

create function public.order_step(p_supplier uuid default null,p_item uuid default null,p_qty int default null,p_order uuid default null,p_cancel boolean default false)
returns void language plpgsql security definer set search_path=public as $$
declare o purchase_orders%rowtype;
begin
 if not has_any_role(array['inventory_manager','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 if p_order is null then
  insert into purchase_orders(supplier_id,item_id,quantity) values(p_supplier,p_item,p_qty);
 else
  select * into o from purchase_orders where id=p_order and status='ordered' for update;
  if not found then raise exception 'Order is not open'; end if;
  if p_cancel then update purchase_orders set status='cancelled' where id=o.id;
  else
   update purchase_orders set status='received',received_at=now() where id=o.id;
   update inventory_items set quantity=quantity+o.quantity where id=o.item_id;
   insert into inventory_transactions(item_id,change,note) values(o.item_id,o.quantity,'Received purchase order '||o.id);
  end if;
 end if;
end $$;
