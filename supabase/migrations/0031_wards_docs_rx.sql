-- 1. Wards can be renamed and deactivated
alter table public.wards add column if not exists is_active boolean not null default true;
create policy w_upd on public.wards for update using(public.has_any_role(array['ward_manager','hospital_admin','super_admin']::public.app_role[]));

-- 2. Documents: removed by staff or the patient who owns them; the action is audited
create function public.delete_document(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare d patient_documents%rowtype;
begin
 select * into d from patient_documents where id=p_id;
 if not found then raise exception 'Document not found'; end if;
 if not (has_any_role(array['doctor','nurse','receptionist']::app_role[])
  or exists(select 1 from patients where id=d.patient_id and user_id=auth.uid())) then raise exception 'Not allowed'; end if;
 delete from storage.objects where bucket_id='patient-docs' and name=d.path;
 delete from patient_documents where id=p_id;
 insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'document_deleted','patient_documents',d.patient_id::text);
end $$;

-- 3. Pharmacist sees only medicine lines of finalised prescriptions, never clinical notes
create table public.prescription_dispensing(prescription_id uuid primary key references public.prescriptions(id),
 dispensed_by uuid default auth.uid(), dispensed_at timestamptz not null default now());
alter table public.prescription_dispensing enable row level security;
create policy s on public.prescription_dispensing for select using(public.has_any_role(array['pharmacist','super_admin']::public.app_role[]));
create function public.pharmacy_queue() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not has_any_role(array['pharmacist','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'patient_code',pt.patient_code,'issued',c.finalized_at,
   'items',(select jsonb_agg(jsonb_build_object('medicine',i.medicine_name,'dose',i.dose,'frequency',i.frequency,'days',i.duration_days,'instructions',i.instructions) order by i.position)
            from prescription_items i where i.prescription_id=p.id)) order by c.finalized_at)
  from prescriptions p join consultations c on c.id=p.consultation_id join patients pt on pt.id=c.patient_id
  where c.status='final' and c.finalized_at>now()-interval '7 days'
   and not exists(select 1 from prescription_dispensing x where x.prescription_id=p.id)),'[]');
end $$;
create function public.mark_dispensed(p_prescription uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not has_any_role(array['pharmacist','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 insert into prescription_dispensing(prescription_id) values(p_prescription);
exception when unique_violation then raise exception 'Already marked as dispensed';
end $$;
