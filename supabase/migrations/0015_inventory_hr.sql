create table public.inventory_items(id uuid primary key default gen_random_uuid(), name text not null unique,
 category text not null check(category in('equipment','consumable','surgical','device','general')),
 quantity int not null default 0 check(quantity>=0), reorder_level int not null default 0 check(reorder_level>=0));
create table public.inventory_transactions(id uuid primary key default gen_random_uuid(),
 item_id uuid not null references public.inventory_items(id), change int not null check(change<>0),
 note text, by_user uuid default auth.uid(), at timestamptz not null default now());
create table public.leave_requests(id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid(), from_date date not null, to_date date not null, reason text not null,
 status text not null default 'pending' check(status in('pending','approved','rejected')),
 decided_by uuid, created_at timestamptz not null default now(), check(to_date>=from_date));
alter table public.inventory_items enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.leave_requests enable row level security;
create policy s on public.inventory_items for select using(public.has_any_role(array['inventory_manager','super_admin']::public.app_role[]));
create policy w on public.inventory_items for insert with check(public.has_any_role(array['inventory_manager','super_admin']::public.app_role[]));
create policy s on public.inventory_transactions for select using(public.has_any_role(array['inventory_manager','super_admin']::public.app_role[]));
create policy own on public.leave_requests for select using(user_id=auth.uid());
create policy hr on public.leave_requests for select using(public.has_any_role(array['hr_manager','super_admin']::public.app_role[]));

create function public.inventory_step(p_item uuid,p_change int,p_note text default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not has_any_role(array['inventory_manager','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 update inventory_items set quantity=quantity+p_change where id=p_item;
 if not found then raise exception 'Item not found'; end if;
 insert into inventory_transactions(item_id,change,note) values(p_item,p_change,p_note);
end $$;
create function public.leave_step(p_from date default null,p_to date default null,p_reason text default null,p_id uuid default null,p_approve boolean default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 if p_id is null then
  insert into leave_requests(from_date,to_date,reason) values(p_from,p_to,p_reason);
 else
  if not has_any_role(array['hr_manager','super_admin']::app_role[]) then raise exception 'Only HR can decide leave'; end if;
  update leave_requests set status=case when p_approve then 'approved' else 'rejected' end,decided_by=auth.uid()
   where id=p_id and status='pending' and user_id<>auth.uid();
  if not found then raise exception 'Request not pending, or it is your own'; end if;
 end if;
end $$;
