create table public.lab_tests(id uuid primary key default gen_random_uuid(),
 name text not null unique, kind text not null check(kind in('lab','radiology')),
 price numeric(12,2) not null default 0 check(price>=0), is_active boolean not null default true);
alter table public.lab_tests enable row level security;
create policy s on public.lab_tests for select using(public.has_any_role(array['doctor','lab_technician','radiology_technician','accountant','hospital_admin','super_admin']::public.app_role[]));
create policy w_ins on public.lab_tests for insert with check(public.has_any_role(array['hospital_admin','super_admin']::public.app_role[]));
create policy w_upd on public.lab_tests for update using(public.has_any_role(array['hospital_admin','super_admin']::public.app_role[]));

-- Requests must now name an active catalogue test of the same kind.
create or replace function public.lab_step(p_patient_code text default null,p_kind text default null,p_test text default null,p_id uuid default null,p_result text default null)
returns void language plpgsql security definer set search_path=public as $$
declare tech boolean:=has_any_role(array['lab_technician','radiology_technician']::app_role[]);
begin
 if p_id is null then
  if not has_role('doctor') then raise exception 'Only doctors request tests'; end if;
  if not exists(select 1 from lab_tests where name=p_test and kind=p_kind and is_active) then raise exception 'Test is not in the active catalogue'; end if;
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
