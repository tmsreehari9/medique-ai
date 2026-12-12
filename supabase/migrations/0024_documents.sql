insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('patient-docs','patient-docs',false,5242880,array['application/pdf','image/png','image/jpeg']) on conflict(id) do nothing;

create table public.patient_documents(id uuid primary key default gen_random_uuid(),
 patient_id uuid not null references public.patients(id), path text not null unique, file_name text not null,
 uploaded_by uuid default auth.uid(), created_at timestamptz not null default now());
alter table public.patient_documents enable row level security;
create policy own on public.patient_documents for select using(patient_id in(select id from public.patients where user_id=auth.uid()));
create policy staff on public.patient_documents for select using(public.has_any_role(array['doctor','nurse','receptionist']::public.app_role[]));

-- Files live under <patient id>/ ; only that patient or clinical/front-desk staff may touch them.
create policy docs_insert on storage.objects for insert to authenticated with check(bucket_id='patient-docs' and (
 public.has_any_role(array['doctor','nurse','receptionist']::public.app_role[])
 or (storage.foldername(name))[1] in(select id::text from public.patients where user_id=auth.uid())));
create policy docs_select on storage.objects for select to authenticated using(bucket_id='patient-docs' and (
 public.has_any_role(array['doctor','nurse','receptionist']::public.app_role[])
 or (storage.foldername(name))[1] in(select id::text from public.patients where user_id=auth.uid())));

create function public.register_document(p_patient uuid,p_path text,p_name text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if split_part(p_path,'/',1)<>p_patient::text then raise exception 'Invalid file path'; end if;
 if not (has_any_role(array['doctor','nurse','receptionist']::app_role[])
  or exists(select 1 from patients where id=p_patient and user_id=auth.uid())) then raise exception 'Not allowed'; end if;
 if not exists(select 1 from storage.objects where bucket_id='patient-docs' and name=p_path) then raise exception 'File was not uploaded'; end if;
 insert into patient_documents(patient_id,path,file_name) values(p_patient,p_path,left(p_name,200));
 insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'document_added','patient_documents',p_patient::text);
end $$;
