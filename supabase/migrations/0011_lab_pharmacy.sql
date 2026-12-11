create table public.medicines(id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.medicine_batches(id uuid primary key default gen_random_uuid(),
 medicine_id uuid not null references public.medicines(id), batch_no text not null,
 expiry date not null, quantity int not null check(quantity>=0), unique(medicine_id,batch_no));
create table public.stock_movements(id uuid primary key default gen_random_uuid(),
 batch_id uuid not null references public.medicine_batches(id), change int not null,
 by_user uuid default auth.uid(), at timestamptz not null default now());
create table public.lab_orders(id uuid primary key default gen_random_uuid(),
 patient_id uuid not null references public.patients(id), kind text not null check(kind in('lab','radiology')),
 test_name text not null, status text not null default 'requested' check(status in('requested','resulted','published')),
 result text, entered_by uuid, published_by uuid, created_at timestamptz not null default now());

alter table public.medicines enable row level security;
alter table public.medicine_batches enable row level security;
alter table public.stock_movements enable row level security;
alter table public.lab_orders enable row level security;
create policy p on public.medicines for all using(public.has_any_role(array['pharmacist','super_admin']::public.app_role[]));
create policy p on public.medicine_batches for select using(public.has_any_role(array['pharmacist','super_admin']::public.app_role[]));
create policy p on public.stock_movements for select using(public.has_any_role(array['pharmacist','super_admin']::public.app_role[]));
create policy staff on public.lab_orders for select using(public.has_any_role(array['doctor','lab_technician','radiology_technician']::public.app_role[]));
create policy own on public.lab_orders for select using(status='published' and patient_id in(select id from public.patients where user_id=auth.uid()));

-- stock changes only through this function; first-expiry-first-out, never expired, never negative
create function public.move_stock(p_medicine uuid,p_qty int,p_batch text default null,p_expiry date default null)
returns void language plpgsql security definer set search_path=public as $$
declare b record; need int:=p_qty; take int; bid uuid;
begin
 if not has_any_role(array['pharmacist','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 if p_qty is null or p_qty<=0 then raise exception 'Quantity must be positive'; end if;
 if p_batch is not null then
  if p_expiry is null or p_expiry<=current_date then raise exception 'Expiry must be in the future'; end if;
  insert into medicine_batches(medicine_id,batch_no,expiry,quantity) values(p_medicine,p_batch,p_expiry,p_qty)
  on conflict(medicine_id,batch_no) do update set quantity=medicine_batches.quantity+excluded.quantity returning id into bid;
  insert into stock_movements(batch_id,change) values(bid,p_qty); return;
 end if;
 for b in select * from medicine_batches where medicine_id=p_medicine and expiry>current_date and quantity>0 order by expiry for update loop
  take:=least(need,b.quantity);
  update medicine_batches set quantity=quantity-take where id=b.id;
  insert into stock_movements(batch_id,change) values(b.id,-take);
  need:=need-take; exit when need=0;
 end loop;
 if need>0 then raise exception 'Not enough unexpired stock'; end if;
end $$;

create function public.lab_step(p_patient_code text default null,p_kind text default null,p_test text default null,p_id uuid default null,p_result text default null)
returns void language plpgsql security definer set search_path=public as $$
declare tech boolean:=has_any_role(array['lab_technician','radiology_technician']::app_role[]);
begin
 if p_id is null then
  if not has_role('doctor') then raise exception 'Only doctors request tests'; end if;
  insert into lab_orders(patient_id,kind,test_name) select id,p_kind,p_test from patients where patient_code=p_patient_code;
  if not found then raise exception 'Patient not found'; end if;
 elsif p_result is not null then
  if not tech then raise exception 'Only technicians enter results'; end if;
  update lab_orders set result=p_result,status='resulted',entered_by=auth.uid() where id=p_id and status='requested';
  if not found then raise exception 'Order is not awaiting a result'; end if;
 else
  if not has_role('doctor') then raise exception 'Only a doctor can publish'; end if;
  update lab_orders set status='published',published_by=auth.uid() where id=p_id and status='resulted';
  if not found then raise exception 'No result to publish'; end if;
 end if;
end $$;
