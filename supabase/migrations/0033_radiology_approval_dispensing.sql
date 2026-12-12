-- Run AFTER 0032 has been run on its own (a new enum value cannot be used in the same transaction).
create or replace function public.lab_step(p_patient_code text default null,p_kind text default null,p_test text default null,p_id uuid default null,p_result text default null)
returns void language plpgsql security definer set search_path=public as $$
declare tech boolean:=has_any_role(array['lab_technician','radiology_technician','radiologist']::app_role[]); o lab_orders%rowtype; t lab_tests%rowtype;
begin
 if p_id is null then
  if not has_role('doctor') then raise exception 'Only doctors request tests'; end if;
  select * into t from lab_tests where name=p_test and kind=p_kind and is_active;
  if not found then raise exception 'Test is not in the catalogue'; end if;
  insert into lab_orders(patient_id,kind,test_name) select id,t.kind,t.name from patients where patient_code=p_patient_code;
  if not found then raise exception 'Patient not found'; end if;
 elsif p_result is not null then
  if not tech then raise exception 'Only technicians enter results'; end if;
  update lab_orders set result=p_result,status='resulted',entered_by=auth.uid() where id=p_id and status='requested';
  if not found then raise exception 'Order is not awaiting a result'; end if;
 else
  select * into o from lab_orders where id=p_id and status='resulted';
  if not found then raise exception 'No result to publish'; end if;
  -- radiology reports need radiologist approval, by someone other than the person who entered them
  if o.kind='radiology' then
   if not has_role('radiologist') then raise exception 'Only a radiologist can approve radiology reports'; end if;
   if o.entered_by=auth.uid() then raise exception 'A different person must approve the report'; end if;
  elsif not has_role('doctor') then raise exception 'Only a doctor can publish'; end if;
  update lab_orders set status='published',published_by=auth.uid() where id=p_id;
 end if;
end $$;
drop policy if exists staff on public.lab_orders;
create policy staff on public.lab_orders for select using(public.has_any_role(array['doctor','lab_technician','radiology_technician','radiologist']::public.app_role[]));

-- Dispense a prescription: deduct stock for each line and mark it dispensed, all in one transaction.
create function public.dispense_rx(p_rx uuid,p_lines jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare l jsonb; m uuid;
begin
 if not has_any_role(array['pharmacist','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 if exists(select 1 from prescription_dispensing where prescription_id=p_rx) then raise exception 'Already marked as dispensed'; end if;
 for l in select * from jsonb_array_elements(coalesce(p_lines,'[]')) loop
  if coalesce((l->>'qty')::int,0)<=0 then continue; end if;
  select id into m from medicines where lower(name)=lower(trim(l->>'medicine'));
  if m is null then raise exception 'Medicine "%" is not in the catalogue', l->>'medicine'; end if;
  perform move_stock(m,(l->>'qty')::int);
 end loop;
 insert into prescription_dispensing(prescription_id) values(p_rx);
end $$;
